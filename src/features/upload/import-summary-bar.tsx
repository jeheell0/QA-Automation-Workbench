"use client";

import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ImportProcessingResult, ParsedWorkbookResult } from "@/types";

export interface ImportSummaryBarProps {
  parsed: ParsedWorkbookResult;
  result: ImportProcessingResult;
  showMappingPanel: boolean;
  onToggleMappingPanel: () => void;
  onSelectSheet: (sheetName: string) => void;
}

export function ImportSummaryBar({
  parsed,
  result,
  showMappingPanel,
  onToggleMappingPanel,
  onSelectSheet,
}: ImportSummaryBarProps) {
  const { summary } = result;
  const isCsv = parsed.format === "csv";
  const hasMultipleSheets = !isCsv && parsed.sheetNames.length > 1;

  const parseOutcome =
    summary.errorCount > 0
      ? {
          label: "Parsed with Errors",
          icon: XCircle,
          className:
            "border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)]",
        }
      : summary.warningCount > 0
        ? {
            label: "Parsed with Warnings",
            icon: AlertTriangle,
            className:
              "border-[var(--status-flaky-border)] bg-[var(--status-flaky-bg)] text-[var(--status-flaky-fg)]",
          }
        : {
            label: "Parsed Successfully",
            icon: CheckCircle2,
            className:
              "border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] text-[var(--status-pass-fg)]",
          };

  const ParseIcon = parseOutcome.icon;

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${parseOutcome.className}`}
            >
              <ParseIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {parseOutcome.label}
            </span>

            <Badge variant="default">
              Format: {parsed.format.toUpperCase()}
            </Badge>

            <Badge variant="muted">
              Header Row: Row {result.headerRowNumber}
            </Badge>

            {isCsv ? (
              <Badge variant="emerald">Single CSV Data Source</Badge>
            ) : !hasMultipleSheets ? (
              <Badge variant="emerald">
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                Sheet: {result.sheetName}
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {hasMultipleSheets ? (
              <div className="flex items-center gap-2">
                <Label
                  htmlFor="worksheet-select"
                  className="text-xs text-[var(--text-secondary)]"
                >
                  Worksheet
                </Label>
                <Select
                  value={result.sheetName}
                  onValueChange={onSelectSheet}
                >
                  <SelectTrigger
                    id="worksheet-select"
                    className="h-9 w-[200px]"
                    aria-label="Select worksheet"
                  >
                    <SelectValue placeholder="Choose worksheet" />
                  </SelectTrigger>
                  <SelectContent>
                    {parsed.sheetNames.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <Button
              type="button"
              variant={showMappingPanel ? "secondary" : "outline"}
              size="sm"
              onClick={onToggleMappingPanel}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              {showMappingPanel
                ? "Hide Column Mapping"
                : result.needsMappingConfirmation
                  ? "Confirm Column Mapping"
                  : "Review Column Mapping"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryStatCard
          label="Data Records"
          value={summary.totalDataRecords}
          hint={
            summary.skippedEmptyRowCount > 0
              ? `${summary.skippedEmptyRowCount} empty row${summary.skippedEmptyRowCount === 1 ? "" : "s"} ignored`
              : "Non-empty imported rows"
          }
        />
        <SummaryStatCard
          label="Ready for Review"
          value={summary.readyForReviewCount}
          hint="Has title, steps & expected"
          tone="pass"
        />
        <SummaryStatCard
          label="Incomplete"
          value={summary.incompleteCount}
          hint="Missing required details"
          tone="warning"
        />
        <SummaryStatCard
          label="Invalid"
          value={summary.invalidCount}
          hint="Needs mapping or correction"
          tone="error"
        />
        <SummaryStatCard
          label="Validation Issues"
          value={summary.errorCount + summary.warningCount}
          hint={`${summary.errorCount} error${summary.errorCount === 1 ? "" : "s"} · ${summary.warningCount} warning${summary.warningCount === 1 ? "" : "s"}`}
        />
      </div>
    </div>
  );
}

function SummaryStatCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  tone?: "pass" | "warning" | "error";
}) {
  const valueColor =
    tone === "pass"
      ? "text-[var(--status-pass-fg)]"
      : tone === "warning"
        ? "text-[var(--status-flaky-fg)]"
        : tone === "error"
          ? "text-[var(--status-fail-fg)]"
          : "text-[var(--text-primary)]";

  return (
    <Card>
      <CardContent className="space-y-1 p-4">
        <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
        <p className={`text-2xl font-semibold tracking-tight ${valueColor}`}>
          {value}
        </p>
        <p className="text-xs text-[var(--text-secondary)]">{hint}</p>
      </CardContent>
    </Card>
  );
}
