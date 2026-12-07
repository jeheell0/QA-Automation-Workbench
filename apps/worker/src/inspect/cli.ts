import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { autoReadPageElements, scanHtmlElements } from "./scan-page.js";

async function main(): Promise<void> {
  const rawArgs = process.argv.slice(2);
  const expandDropdowns = !rawArgs.includes("--no-expand");
  const args = rawArgs.filter((arg) => arg !== "--no-expand");

  if (args.length === 0) {
    throw new Error(
      "Usage: inspect <url> [output.json] [--no-expand] OR inspect --html <input.html> [output.json] [source-url]",
    );
  }

  let outputPath: string | undefined;
  let result;

  if (args[0] === "--html") {
    const [, htmlFilePath, outArg, sourceUrl] = args;
    if (!htmlFilePath) {
      throw new Error("Usage: inspect --html <input.html> [output.json] [source-url]");
    }
    const html = await fs.readFile(htmlFilePath, "utf8");
    outputPath = outArg;
    result = await scanHtmlElements(html, sourceUrl);
  } else {
    const [targetUrl, outArg] = args;
    if (!targetUrl) {
      throw new Error("Usage: inspect <url> [output.json] [--no-expand]");
    }
    outputPath = outArg;
    result = await autoReadPageElements(targetUrl, { expandDropdowns });
  }

  const serialized = JSON.stringify(result, null, 2);

  if (outputPath) {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, serialized, "utf8");
    return;
  }

  console.log(serialized);
}

main().catch((error: unknown) => {
  console.error("QA inspect failed:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
});
