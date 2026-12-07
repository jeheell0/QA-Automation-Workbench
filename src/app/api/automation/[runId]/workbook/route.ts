import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { isLocalDemoAuthEnabled } from "@/lib/env";
import { isValidAutomationRunId } from "@/services/upload/automation-artifacts";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ runId: string }>;
}

export async function GET(_request: Request, context: RouteContext): Promise<Response> {
  if (isLocalDemoAuthEnabled()) {
    return Response.json(
      { error: "Workbook downloads are disabled for local demo accounts." },
      { status: 403 },
    );
  }

  const { runId } = await context.params;
  if (!isValidAutomationRunId(runId)) {
    return Response.json({ error: "Workbook not found." }, { status: 404 });
  }

  const artifactRoot = path.join(
    process.cwd(),
    "apps",
    "worker",
    "artifacts",
    "workflow",
    `web-${runId}`,
  );
  try {
    const runDirectories = (await readdir(artifactRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && entry.name.startsWith("run-"));
    if (runDirectories.length !== 1) {
      return Response.json({ error: "Workbook not found." }, { status: 404 });
    }

    const runDirectory = path.join(artifactRoot, runDirectories[0]!.name);
    const workbooks = (await readdir(runDirectory))
      .filter((name) => name.endsWith(".results.xlsx"));
    if (workbooks.length !== 1) {
      return Response.json({ error: "Workbook not found." }, { status: 404 });
    }

    const workbookName = workbooks[0]!;
    const content = await readFile(path.join(runDirectory, workbookName));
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
