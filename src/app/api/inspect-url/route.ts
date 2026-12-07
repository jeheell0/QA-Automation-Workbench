import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export const runtime = "nodejs";

const MAX_HTML_BYTES = 10 * 1024 * 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateUrl(raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new Error("Enter a valid absolute HTTP(S) URL.");
  }
  if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) {
    throw new Error("URL must use http:// or https:// with a host and no embedded credentials.");
  }
  return parsed;
}

function normalizeAllowedOrigins(raw: string): string {
  const origins = new Set<string>();
  for (const entry of raw.split(",").map((s) => s.trim()).filter(Boolean)) {
    const parsed = validateUrl(entry);
    origins.add(parsed.origin);
  }
  return Array.from(origins).join(",");
}

function findNpmCliPath(): string {
  for (const directory of (process.env.PATH ?? "").split(path.delimiter)) {
    const commandPath = path.join(directory, "npm.cmd");
    const cliPath = path.join(directory, "node_modules", "npm", "bin", "npm-cli.js");
    if (existsSync(commandPath) && existsSync(cliPath)) return cliPath;
  }
  throw new Error("Could not find the npm CLI. Start the workbench with npm run dev.");
}

async function runWorkerInspect(
  workerArgs: string[],
  envOverrides?: Record<string, string>,
): Promise<void> {
  const npmExecPath =
    process.env.npm_execpath ??
    (process.platform === "win32" ? findNpmCliPath() : undefined);
  const npmArguments = [
    "run",
    "inspect",
    "--workspace=@playwright-automation/worker",
    "--",
    ...workerArgs,
  ];
  const command = npmExecPath ? process.execPath : "npm";
  const commandArguments = npmExecPath ? [npmExecPath, ...npmArguments] : npmArguments;

  const stderrChunks: string[] = [];

  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, commandArguments, {
      cwd: process.cwd(),
      env: {
        ...process.env,
        ...envOverrides,
      },
      stdio: ["ignore", "pipe", "pipe"],
      shell: false,
    });

    child.stderr?.on("data", (chunk: Buffer | string) => {
      stderrChunks.push(chunk.toString());
    });

    child.once("error", (error) => {
      reject(new Error(`Could not start worker inspect command: ${error.message}`));
    });

    child.once("close", (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      const stderrText = stderrChunks.join("");
      const workerErrorMatch = stderrText.match(/QA inspect failed:\s*(.+)/);
      const detail = workerErrorMatch?.[1]?.trim();
      reject(
        new Error(
          detail ||
            `Worker inspect command exited with ${signal ? `signal ${signal}` : `code ${code ?? "unknown"}`}.`,
        ),
      );
    });
  });
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!isRecord(body)) {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "qa-inspect-"));
  const outputPath = path.join(temporaryDirectory, "elements.json");

  try {
    if (body.mode === "html") {
      if (typeof body.html !== "string" || !body.html.trim()) {
        return Response.json({ error: "Paste or upload HTML content to inspect." }, { status: 400 });
      }
      if (Buffer.byteLength(body.html, "utf8") > MAX_HTML_BYTES) {
        return Response.json({ error: "HTML input exceeds the 10 MB limit." }, { status: 413 });
      }

      const htmlPath = path.join(temporaryDirectory, "page.html");
      await writeFile(htmlPath, body.html, "utf8");

      const args = ["--html", htmlPath, outputPath];
      if (typeof body.sourceUrl === "string" && body.sourceUrl.trim()) {
        args.push(body.sourceUrl.trim());
      }

      await runWorkerInspect(args);
      const raw = await readFile(outputPath, "utf8");
      const parsed: unknown = JSON.parse(raw);
      return Response.json(parsed);
    }

    if (typeof body.url !== "string" || !body.url.trim()) {
      return Response.json({ error: "Provide a target URL to inspect." }, { status: 400 });
    }

    let targetUrl: URL;
    try {
      targetUrl = validateUrl(body.url);
    } catch (error) {
      return Response.json(
        { error: error instanceof Error ? error.message : "Invalid URL." },
        { status: 400 },
      );
    }

    const envOverrides: Record<string, string> = {};
    if (typeof body.allowedOrigins === "string" && body.allowedOrigins.trim()) {
      try {
        const normalized = normalizeAllowedOrigins(body.allowedOrigins);
        if (normalized) {
          envOverrides.QA_ALLOWED_ORIGINS = normalized;
        }
      } catch (error) {
        return Response.json(
          {
            error:
              error instanceof Error
                ? `Invalid Allowed Origins: ${error.message}`
                : "Invalid Allowed Origins value.",
          },
          { status: 400 },
        );
      }
    } else if (body.allowTargetOrigin === true) {
      const existing = process.env.QA_ALLOWED_ORIGINS?.trim();
      const combined = existing ? `${existing},${targetUrl.origin}` : targetUrl.origin;
      envOverrides.QA_ALLOWED_ORIGINS = normalizeAllowedOrigins(combined);
    }

    const inspectArgs = [targetUrl.toString(), outputPath];
    if (body.expandDropdowns === false) {
      inspectArgs.push("--no-expand");
    }

    await runWorkerInspect(inspectArgs, envOverrides);
    const raw = await readFile(outputPath, "utf8");
    const parsed: unknown = JSON.parse(raw);
    return Response.json(parsed);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to inspect the target page.";
    const status = /not in QA_ALLOWED_ORIGINS|No approved origins|Cloudflare|anti-bot/i.test(message)
      ? 403
      : 500;
    return Response.json({ error: message }, { status });
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}
