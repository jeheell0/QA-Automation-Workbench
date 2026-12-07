import path from "node:path";

export function inputArtifactDirectory(artifactsRoot: string, inputName: string): string {
  const fileName = path.basename(inputName.replace(/\\/g, "/"));
  const baseName = fileName
    .replace(/\.pipeline\.json$/i, "")
    .replace(/\.[^.]*$/, "");
  const safeName = baseName
    .replace(/[<>:"|?*\x00-\x1f]/g, "_")
    .replace(/^[. ]+|[. ]+$/g, "");
  const directoryName = safeName || "workbook";

  return path.join(
    artifactsRoot,
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(directoryName)
      ? `_${directoryName}`
      : directoryName,
  );
}
