"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Globe,
  Info,
  LoaderCircle,
  WandSparkles,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ColumnMappingPanel } from "@/features/upload/column-mapping-panel";
import { ConversionResultsPanel } from "@/features/upload/conversion-results-panel";
import { FileDropzone } from "@/features/upload/file-dropzone";
import { ImportSummaryBar } from "@/features/upload/import-summary-bar";
import { RecordDetailDialog } from "@/features/upload/record-detail-dialog";
import { TestCasePreviewTable } from "@/features/upload/test-case-preview-table";
import {
  UploadedFileCard,
  type UploadedFileStatus,
} from "@/features/upload/uploaded-file-card";
import { ValidationPanel } from "@/features/upload/validation-panel";
import {
  parseBrowserWorkbookFile,
  processParsedWorksheet,
  WorkbookImportError,
} from "@/services/upload";
import {
  runWorkbookConversion,
  type WorkbookConversionResult,
} from "@/services/upload/conversion-service";
import {
  runWorkbookAutomation,
  type WorkbookAutomationResult,
} from "@/services/upload/automation-service";
import type {
  CanonicalImportField,
  ColumnMapping,
  ParsedWorkbookResult,
} from "@/types";

function extractWorkbookOrigins(parsed: ParsedWorkbookResult): string[] {
  const originSet = new Set<string>();
  const urlKeyPattern = /\bURL\s*[:=]\s*(https?:\/\/[^\s"'<>`)\]},;]+)/gi;
  const generalUrlPattern = /https?:\/\/[^\s"'<>`)\]},;]+/gi;

  const addCandidate = (raw: string) => {
    const cleaned = raw.replace(/[.,;:]+$/, "");
    try {
      const parsedUrl = new URL(cleaned);
      if (
        ["http:", "https:"].includes(parsedUrl.protocol) &&
        parsedUrl.hostname &&
        !parsedUrl.username &&
        !parsedUrl.password
      ) {
        originSet.add(parsedUrl.origin);
      }
    } catch {
      // Ignore malformed URL strings.
    }
  };

  for (const sheet of Object.values(parsed.worksheets)) {
    for (const row of sheet.rows) {
      for (const cell of row) {
        if (!cell || !cell.includes("http")) continue;
        for (const match of cell.matchAll(urlKeyPattern)) {
          if (match[1]) addCandidate(match[1]);
        }
        for (const match of cell.matchAll(generalUrlPattern)) {
          if (match[0]) addCandidate(match[0]);
        }
      }
    }
  }

  return Array.from(originSet);
}

export function WorkbookUploadWorkbench() {
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [selectedFileMeta, setSelectedFileMeta] = React.useState<{
    name: string;
    size: number;
  } | null>(null);
  const [parsingPhase, setParsingPhase] = React.useState<
    "idle" | "reading" | "parsing" | "validating"
  >("idle");
  const [readProgress, setReadProgress] = React.useState<number | null>(null);
  const [isConverting, setIsConverting] = React.useState(false);
  const [conversionError, setConversionError] = React.useState<string | null>(
    null,
  );
  const [conversionResult, setConversionResult] =
    React.useState<WorkbookConversionResult | null>(null);
  const [isAutomating, setIsAutomating] = React.useState(false);
  const [allowedOrigins, setAllowedOrigins] = React.useState("");
  const [automationError, setAutomationError] = React.useState<string | null>(null);
  const [automationResult, setAutomationResult] =
    React.useState<WorkbookAutomationResult | null>(null);
  const [parseError, setParseError] = React.useState<{
    message: string;
    remediation?: string;
    recoverable: boolean;
  } | null>(null);

  const [parsedWorkbook, setParsedWorkbook] =
    React.useState<ParsedWorkbookResult | null>(null);
  const [selectedSheetName, setSelectedSheetName] = React.useState<string>("");
  const [headerRowOverride, setHeaderRowOverride] = React.useState<
    number | undefined
  >(undefined);
  const [mappingOverride, setMappingOverride] = React.useState<
    ColumnMapping | undefined
  >(undefined);
  const [manualMappingOpen, setManualMappingOpen] = React.useState<
    boolean | null
  >(null);
  const [selectedRecordId, setSelectedRecordId] = React.useState<string | null>(
    null,
  );

  const previewSectionRef = React.useRef<HTMLDivElement | null>(null);

  const handleReset = React.useCallback(() => {
    setSelectedFile(null);
    setSelectedFileMeta(null);
    setParsingPhase("idle");
    setReadProgress(null);
    setIsConverting(false);
    setConversionError(null);
    setConversionResult(null);
    setIsAutomating(false);
    setAutomationError(null);
    setAutomationResult(null);
    setParseError(null);
    setParsedWorkbook(null);
    setSelectedSheetName("");
    setHeaderRowOverride(undefined);
    setMappingOverride(undefined);
    setManualMappingOpen(null);
    setSelectedRecordId(null);
  }, []);

  const handleRunConversion = React.useCallback(async () => {
    if (!selectedFile) return;
    setIsConverting(true);
    setConversionError(null);
    setConversionResult(null);
    try {
      setConversionResult(await runWorkbookConversion(selectedFile));
    } catch (error) {
      setConversionError(
        error instanceof Error ? error.message : "Pipeline and conversion failed.",
      );
    } finally {
      setIsConverting(false);
    }
  }, [selectedFile]);

  const handleRunAutomation = React.useCallback(async () => {
    if (!selectedFile) return;
    setIsAutomating(true);
    setAutomationError(null);
    setAutomationResult(null);
    try {
      setAutomationResult(await runWorkbookAutomation(selectedFile, allowedOrigins));
    } catch (error) {
      setAutomationError(
        error instanceof Error ? error.message : "Workbook automation failed.",
      );
    } finally {
      setIsAutomating(false);
    }
  }, [selectedFile, allowedOrigins]);

  const runFileImport = React.useCallback(async (file: File) => {
    setSelectedFile(file);
    setSelectedFileMeta({ name: file.name, size: file.size });
    setParseError(null);
    setConversionError(null);
    setConversionResult(null);
    setAutomationError(null);
    setAutomationResult(null);
    setParsedWorkbook(null);
    setSelectedSheetName("");
    setHeaderRowOverride(undefined);
    setMappingOverride(undefined);
    setManualMappingOpen(null);
    setSelectedRecordId(null);
    setReadProgress(0);
    setParsingPhase("reading");

    try {
      const parsed = await parseBrowserWorkbookFile(file, {
        onReadProgress: (percent) => setReadProgress(percent),
        onStageChange: (stage) => setParsingPhase(stage),
      });

      setParsingPhase("validating");
      const initialResult = processParsedWorksheet(parsed, {
        sheetName: parsed.selectedSheetName,
      });

      setParsedWorkbook(parsed);
      setSelectedSheetName(parsed.selectedSheetName);
      setManualMappingOpen(initialResult.needsMappingConfirmation);

      const origins = extractWorkbookOrigins(parsed);
      if (origins.length > 0) {
        setAllowedOrigins(origins.join(", "));
      }
    } catch (err) {
      if (err instanceof WorkbookImportError) {
        const nonRecoverableCodes = new Set([
          "UNSUPPORTED_EXTENSION",
          "EMPTY_FILE",
          "FILE_TOO_LARGE",
          "BINARY_AS_CSV",
          "MALFORMED_XLSX",
          "MALFORMED_XLS",
        ]);
        setParseError({
          message: err.message,
          remediation: err.remediation,
          recoverable: !nonRecoverableCodes.has(err.code),
        });
      } else {
        setParseError({
          message:
            "The selected file could not be read as a valid CSV or Excel workbook.",
          remediation:
            "Verify the file is not corrupted or password-protected and try again.",
          recoverable: true,
        });
      }
    } finally {
      setParsingPhase("idle");
      setReadProgress(null);
    }
  }, []);

  const processingResult = React.useMemo(() => {
    if (!parsedWorkbook || !selectedSheetName) {
      return null;
    }
    return processParsedWorksheet(parsedWorkbook, {
      sheetName: selectedSheetName,
      headerRowIndexOverride: headerRowOverride,
      mappingOverride,
    });
  }, [parsedWorkbook, selectedSheetName, headerRowOverride, mappingOverride]);

  const activeWorksheet =
    parsedWorkbook && selectedSheetName
      ? parsedWorkbook.worksheets[selectedSheetName] ?? null
      : null;

  const handleSelectSheet = React.useCallback(
    (sheetName: string) => {
      if (!parsedWorkbook) {
        return;
      }
      setSelectedSheetName(sheetName);
      setHeaderRowOverride(undefined);
      setMappingOverride(undefined);
      setSelectedRecordId(null);
      const nextResult = processParsedWorksheet(parsedWorkbook, { sheetName });
      setManualMappingOpen(nextResult.needsMappingConfirmation);
    },
    [parsedWorkbook],
  );

  const handleChangeHeaderRow = React.useCallback((rowIndex: number) => {
    setHeaderRowOverride(rowIndex);
    setMappingOverride(undefined);
    setSelectedRecordId(null);
  }, []);

  const handleChangeMapping = React.useCallback(
    (field: CanonicalImportField, column: string | null) => {
      if (!processingResult) {
        return;
      }
      setMappingOverride({
        ...processingResult.mapping,
        [field]: column,
      });
    },
    [processingResult],
  );

  const handleResetAutoMapping = React.useCallback(() => {
    setHeaderRowOverride(undefined);
    setMappingOverride(undefined);
  }, []);

  const handleJumpToRecords = React.useCallback(() => {
    previewSectionRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const isParsing = parsingPhase !== "idle" || isConverting || isAutomating;
  const showMappingPanel =
    manualMappingOpen ?? processingResult?.needsMappingConfirmation ?? false;

  const selectedRecord =
    processingResult?.records.find((r) => r.id === selectedRecordId) ?? null;

  // Derive accurate file card status & concise supporting message
  let fileCardStatus: UploadedFileStatus = "selected";
  let fileCardDetail = "Queued for local parsing";

  if (parsingPhase === "reading") {
    fileCardStatus = "reading";
    fileCardDetail = "Reading file bytes locally in your browser";
  } else if (parsingPhase === "parsing") {
    fileCardStatus = "parsing";
    fileCardDetail = "Parsing workbook sheets and detecting headers";
  } else if (parsingPhase === "validating") {
    fileCardStatus = "validating";
    fileCardDetail = "Normalizing records and validating required fields";
  } else if (isConverting) {
    fileCardStatus = "validating";
    fileCardDetail = "Running the server-side workbook pipeline and conversion";
  } else if (isAutomating) {
    fileCardStatus = "validating";
    fileCardDetail = "Executing Playwright cases and writing workbook results";
  } else if (parseError) {
    fileCardStatus = "failed";
    fileCardDetail = parseError.message;
  } else if (processingResult) {
    const { summary } = processingResult;
    const hasBlockingOrWarnings =
      summary.errorCount > 0 ||
      summary.warningCount > 0 ||
      processingResult.needsMappingConfirmation ||
      summary.incompleteCount > 0 ||
      summary.invalidCount > 0;

    if (hasBlockingOrWarnings) {
      fileCardStatus = "needs_attention";
      fileCardDetail = `${summary.totalDataRecords} record${summary.totalDataRecords === 1 ? "" : "s"} parsed · ${summary.readyForReviewCount} ready for review · ${summary.errorCount + summary.warningCount} issue${summary.errorCount + summary.warningCount === 1 ? "" : "s"}`;
    } else {
      fileCardStatus = "ready";
      fileCardDetail = `${summary.totalDataRecords} record${summary.totalDataRecords === 1 ? "" : "s"} parsed cleanly and ready for review`;
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Prominent Drop Zone */}
      <FileDropzone
        hasSelectedFile={selectedFileMeta !== null}
        hasError={parseError !== null}
        isParsing={isParsing}
        onFileSelected={runFileImport}
      />

      {/* Live status region for screen readers */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {selectedFileMeta
          ? `${selectedFileMeta.name}: ${fileCardDetail}`
          : "No workbook selected."}
      </div>

      {/* 2. Modern Selected-File Card */}
      {selectedFileMeta ? (
        <UploadedFileCard
          fileName={selectedFileMeta.name}
          fileSize={selectedFileMeta.size}
          status={fileCardStatus}
          readProgress={readProgress}
          statusDetail={fileCardDetail}
          canRetry={Boolean(parseError?.recoverable && selectedFile)}
          canJumpToRecords={Boolean(processingResult)}
          onRetry={
            selectedFile ? () => void runFileImport(selectedFile) : undefined
          }
          onJumpToRecords={handleJumpToRecords}
          onRemove={handleReset}
        />
      ) : null}

      {/* 3. Parse Failure Alert */}
      {parseError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Unable to Process Selected File</AlertTitle>
          <AlertDescription className="space-y-1">
            <p>{parseError.message}</p>
            {parseError.remediation ? (
              <p className="text-xs opacity-90">{parseError.remediation}</p>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      {conversionError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Pipeline or Conversion Failed</AlertTitle>
          <AlertDescription>{conversionError}</AlertDescription>
        </Alert>
      ) : null}

      {/* 4. Compact Workbook Guidance (focused initial view when no file is parsed) */}
      {!parsedWorkbook ? (
        <Card className="bg-[var(--surface-elevated)]/80">
          <CardContent className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <FileSpreadsheet
                  className="h-4 w-4 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <span>Recommended Workbook Columns</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Include{" "}
                <strong className="font-semibold text-[var(--text-primary)]">
                  Test Case Title
                </strong>
                ,{" "}
                <strong className="font-semibold text-[var(--text-primary)]">
                  Test Steps
                </strong>
                , and{" "}
                <strong className="font-semibold text-[var(--text-primary)]">
                  Expected Result
                </strong>{" "}
                as required fields, alongside optional{" "}
                <span className="font-medium text-[var(--text-primary)]">
                  Test Case ID, Preconditions, Test Data, Priority,
                </span>{" "}
                and{" "}
                <span className="font-medium text-[var(--text-primary)]">
                  Tags
                </span>
                .
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Info
                  className="h-4 w-4 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <span>Flexible Format Support</span>
              </div>
              <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                <li className="flex items-center gap-2">
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <span>
                    Detects title rows above headers &amp; common column aliases
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <span>
                    Preserves multiline step cells &amp; unmapped source columns
                  </span>
                </li>
              </ul>
              <div className="pt-0.5">
                <Badge variant="muted" className="text-[11px]">
                  Local Review Only · No Browser Tests Executed Here
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* 5. Import Summary, Validation, Mapping & Preview */}
      {parsedWorkbook && processingResult && activeWorksheet ? (
        <div className="space-y-6">
          <ImportSummaryBar
            parsed={parsedWorkbook}
            result={processingResult}
            showMappingPanel={showMappingPanel}
            onToggleMappingPanel={() =>
              setManualMappingOpen((prev) => !(prev ?? showMappingPanel))
            }
            onSelectSheet={handleSelectSheet}
          />

          {showMappingPanel ? (
            <ColumnMappingPanel
              worksheet={activeWorksheet}
              result={processingResult}
              onChangeHeaderRow={handleChangeHeaderRow}
              onChangeMapping={handleChangeMapping}
              onResetAutoMapping={handleResetAutoMapping}
            />
          ) : null}

          <ValidationPanel issues={processingResult.allIssues} />

          <div ref={previewSectionRef} id="imported-records-preview">
            <TestCasePreviewTable
              records={processingResult.records}
              mapping={processingResult.mapping}
              onInspectRecord={setSelectedRecordId}
            />
          </div>

          <Card>
            <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">Continue to server-side pipeline and conversion</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  The worker processes every eligible worksheet, then converts
                  cases into READY or review statuses. Only .xlsx files are
                  supported in this workflow.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => void handleRunConversion()}
                disabled={
                  !selectedFile ||
                  !selectedFile.name.toLocaleLowerCase().endsWith(".xlsx") ||
                  isConverting
                }
              >
                {isConverting ? (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                ) : (
                  <WandSparkles aria-hidden="true" />
                )}
                {isConverting
                  ? "Running Pipeline & Conversion"
                  : "Run Pipeline & Conversion"}
              </Button>
            </CardContent>
          </Card>

          {conversionResult ? (
            <ConversionResultsPanel
              result={conversionResult}
              isAutomating={isAutomating}
              automationError={automationError}
              automationResult={automationResult}
              onProceedAutomation={() => void handleRunAutomation()}
            />
          ) : null}
        </div>
      ) : null}

      <Card>
        <CardContent className="space-y-2 p-5">
          <Label
            htmlFor="qa-allowed-origins-input"
            className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"
          >
            <Globe className="h-4 w-4 text-[var(--gold-primary)]" aria-hidden="true" />
            QA Allowed Origins
          </Label>
          <Input
            id="qa-allowed-origins-input"
            type="text"
            placeholder="https://www.saucedemo.com, https://harayabank.zendesk.com"
            value={allowedOrigins}
            onChange={(event) => setAllowedOrigins(event.target.value)}
            disabled={isAutomating}
          />
          <p className="text-xs text-[var(--text-secondary)]">
            Comma-separated HTTP(S) origins applied dynamically when running workbook automation
            (auto-filled from uploaded workbook URLs; full URLs are normalized to origins
            automatically). Leave blank to auto-extract on the server or fall back to{" "}
            <code>apps/worker/.env</code>.
          </p>
        </CardContent>
      </Card>

      <RecordDetailDialog
        record={selectedRecord}
        onClose={() => setSelectedRecordId(null)}
      />
    </div>
  );
}
