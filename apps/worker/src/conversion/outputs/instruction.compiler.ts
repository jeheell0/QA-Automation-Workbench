import fs from "node:fs/promises";
import path from "node:path";
import type { z } from "zod";
import { InstructionCaseSchema, PlaywrightInstructionFileSchema } from "../schemas/instruction.schema.js";

type InstructionCase = z.infer<typeof InstructionCaseSchema>;

async function writeJsonAtomically(filePath: string, value: unknown): Promise<void> {
  const temporaryPath = `${filePath}.tmp`;
  await fs.writeFile(temporaryPath, JSON.stringify(value, null, 2), "utf8");
  await fs.rename(temporaryPath, filePath);
}

export async function writeConversionOutputs(
  outputDirectory: string,
  baseName: string,
  instructions: InstructionCase[],
  report: Record<string, unknown>,
): Promise<{ instructionFile: string; reportFile: string; clarificationFile: string }> {
  await fs.mkdir(outputDirectory, { recursive: true });
  const instructionFile = path.join(outputDirectory, `${baseName}.playwright-instructions.json`);
  const reportFile = path.join(outputDirectory, `${baseName}.conversion-report.json`);
  const clarificationFile = path.join(outputDirectory, `${baseName}.qa-clarifications.json`);

  const ready = instructions.filter((item) => item.status === "READY");
  const clarifications = instructions.filter((item) => item.status !== "READY");
  const generatedAt = new Date().toISOString();
  const payload = {
    version: 4,
    contract: "qa-playwright-execution-v4",
    generatedAt,
    executionRules: {
      executeOnlyStatus: "READY",
      maxAttempts: 3,
      resultClassification: {
        allPass: "PASS",
        allFail: "FAIL",
        mixedPassFail: "FLAKY",
        executionError: "CANNOT RUN",
      },
      adapterPreflight: "All required adapters must be available before an attempt starts.",
      actionOrder: "Sequential; preserve array order.",
      evidencePolicy: "Record evidence and runtime correlation IDs per attempt; never invent values.",
    },
    testCases: ready,
  };

  // Fail the conversion rather than writing an instruction file Section 3 cannot consume.
  const validatedPayload = PlaywrightInstructionFileSchema.parse(payload);
  await writeJsonAtomically(instructionFile, validatedPayload);
  await writeJsonAtomically(reportFile, report);
  await writeJsonAtomically(clarificationFile, {
    contractVersion: 4,
    generatedAt,
    testCases: clarifications,
  });

  return { instructionFile, reportFile, clarificationFile };
}
