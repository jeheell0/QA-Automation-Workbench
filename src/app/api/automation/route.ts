import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import * as XLSX from "xlsx";
import { runWorkerCommand } from "@/services/upload/worker-command";

export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function safeUploadName(name: string): string {
  return path.basename(name.replace(/\\/g, "/"))
    .replace(/[<>:"|?*\x00-\x1f]/g, "_");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeAllowedOrigins(raw: string): string {
  const origins = new Set<string>();
  for (const entry of raw.split(",").map((s) => s.trim()).filter(Boolean)) {
    let parsed: URL;
    try {
      parsed = new URL(entry);
    } catch {
      throw new Error(`Invalid origin "${entry}". Provide HTTP(S) URLs or origins.`);
    }
    if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) {
      throw new Error("Allowed origins must be HTTP(S) origins without credentials.");
    }
    origins.add(parsed.origin);
  }
  return Array.from(origins).join(",");
}

function extractOriginsFromWorkbookBuffer(buffer: Uint8Array): string {
  const origins = new Set<string>();
  const urlPattern = /https?:\/\/[^\s"'<>`)\]},;]+/gi;

  try {
    const workbook = XLSX.read(buffer, { type: "array" });
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "" });
      for (const row of rows) {
        if (!Array.isArray(row)) continue;
        for (const cell of row) {
          if (typeof cell !== "string" || !cell.includes("http")) continue;
          const matches = cell.match(urlPattern);
          if (!matches) continue;
          for (const rawUrl of matches) {
            const cleaned = rawUrl.replace(/[.,;:]+$/, "");
            try {
              const parsed = new URL(cleaned);
              if (
                ["http:", "https:"].includes(parsed.protocol) &&
                parsed.hostname &&
                !parsed.username &&
                !parsed.password
              ) {
                origins.add(parsed.origin);
              }
            } catch {
              // Skip malformed URL-like text inside cells.
            }
          }
        }
      }
    }
  } catch {
    return "";
  }

  return Array.from(origins).join(",");
}

export async function POST(request: Request): Promise<Response> {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      { error: "Submit the workbook as multipart form data." },
      { status: 400 },
    );
  }
  const upload = formData.get("workbook");
  const rawAllowedOrigins = formData.get("allowedOrigins");

  if (!(upload instanceof File)) {
    return Response.json({ error: "Upload an .xlsx workbook to continue." }, { status: 400 });
  }
  if (!upload.name.toLocaleLowerCase().endsWith(".xlsx")) {
    return Response.json({ error: "Automation currently accepts .xlsx workbooks only." }, { status: 415 });
  }
  if (upload.size === 0) {
    return Response.json({ error: "The selected workbook is empty." }, { status: 400 });
  }
  if (upload.size > MAX_UPLOAD_BYTES) {
    return Response.json({ error: "The workbook exceeds the 10 MB upload limit." }, { status: 413 });
  }

  const envOverrides: Record<string, string> = {};
  if (typeof rawAllowedOrigins === "string" && rawAllowedOrigins.trim()) {
    try {
      const normalized = normalizeAllowedOrigins(rawAllowedOrigins);
      if (normalized) {
        envOverrides.QA_ALLOWED_ORIGINS = normalized;
      }
    } catch (error) {
      return Response.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Invalid Allowed Origins value.",
        },
        { status: 400 },
      );
    }
  }

  const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "qa-automation-"));
  const runId = randomUUID();
  const workerDirectory = path.join(process.cwd(), "apps", "worker");
  const artifactsDirectory = path.join(workerDirectory, "artifacts", "workflow");
  const artifactRoot = path.join(artifactsDirectory, `web-${runId}`);
  const workbookName = safeUploadName(upload.name);
  const workbookPath = path.join(temporaryDirectory, workbookName || "workbook.xlsx");

  try {
    const workbookBytes = new Uint8Array(await upload.arrayBuffer());
    if (!envOverrides.QA_ALLOWED_ORIGINS) {
      const autoOrigins = extractOriginsFromWorkbookBuffer(workbookBytes);
      if (autoOrigins) {
        envOverrides.QA_ALLOWED_ORIGINS = autoOrigins;
      }
    }
    await writeFile(workbookPath, workbookBytes);
    await mkdir(artifactsDirectory, { recursive: true });
    await runWorkerCommand("workflow", ["run", workbookPath, artifactRoot], envOverrides);

    const runDirectories = (await readdir(artifactRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && entry.name.startsWith("run-"));
    if (runDirectories.length !== 1) {
      throw new Error("The workflow did not produce exactly one result directory.");
    }

    const runDirectory = path.join(artifactRoot, runDirectories[0]!.name);
    const baseName = path.basename(workbookName, path.extname(workbookName)) || "workbook";
    const resultsPath = path.join(runDirectory, `${baseName}.execution-results.json`);
    const outputWorkbookPath = path.join(runDirectory, `${baseName}.results.xlsx`);
    const executionResults: unknown = JSON.parse(await readFile(resultsPath, "utf8"));
    if (!isRecord(executionResults)
      || typeof executionResults.generatedAt !== "string"
      || !isRecord(executionResults.counts)
      || typeof executionResults.alreadyPassed !== "number"
      || !Array.isArray(executionResults.cases)) {
      throw new Error("The workflow produced an invalid execution results file.");
    }
    await stat(outputWorkbookPath);

    return Response.json({
      generatedAt: executionResults.generatedAt,
      counts: executionResults.counts,
      alreadyPassed: executionResults.alreadyPassed,
      cases: executionResults.cases,
      outputFileName: `${baseName}.results.xlsx`,
      workbookUrl: `/api/automation/${runId}/workbook`,
    });
  } catch (error) {
    console.error("Workbook automation failed:", error);
    await rm(artifactRoot, { recursive: true, force: true });
    return Response.json(
      {
        error: error instanceof Error ? error.message : "The workbook automation failed.",
      },
      { status: 500 },
    );
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}
