import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { isValidAutomationRunId } from "@/services/upload/automation-artifacts";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ runId: string }>;
}

export async function GET(_request: Request, context: RouteContext): Promise<Response> {
  const { runId } = await context.params;
  if (!isValidAutomationRunId(runId)) {
    return Response.json({ error: "Workbook not found." }, { status: 404 });
  }

  const artifactsRoot = path.join(
    process.cwd(),
    "apps",
    "worker",
    "artifacts",
    "workflow",
  );
  try {
    const artifactRoots = [
      path.join(artifactsRoot, `web-${runId}`),
      ...(await readdir(artifactsRoot, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory())
        .map((entry) => path.join(artifactsRoot, entry.name, `web-${runId}`)),
    ];
    const workbooks: string[] = [];

    for (const artifactRoot of artifactRoots) {
      let runDirectoryNames: string[];
      try {
        runDirectoryNames = (await readdir(artifactRoot, { withFileTypes: true }))
          .filter((entry) => entry.isDirectory() && entry.name.startsWith("run-"))
          .map((entry) => entry.name);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
        throw error;
      }

      if (runDirectoryNames.length !== 1) continue;
      const runDirectory = path.join(artifactRoot, runDirectoryNames[0]!);
      const outputFiles = (await readdir(runDirectory))
        .filter((name) => name.endsWith(".results.xlsx"));
      if (outputFiles.length === 1) {
        workbooks.push(path.join(runDirectory, outputFiles[0]!));
      }
    }

    if (workbooks.length !== 1) {
      return Response.json({ error: "Workbook not found." }, { status: 404 });
    }

    const workbookPath = workbooks[0]!;
    const workbookName = path.basename(workbookPath);
    const content = await readFile(workbookPath);
    return new Response(new Uint8Array(content), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${workbookName.replace(/["\\]/g, "_")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return Response.json({ error: "Workbook not found." }, { status: 404 });
    }
    throw error;
  }
}
