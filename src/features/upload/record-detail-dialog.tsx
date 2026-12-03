"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ReadinessBadge } from "@/features/upload/readiness-badge";
import type { ImportedTestCase } from "@/types";

export interface RecordDetailDialogProps {
  record: ImportedTestCase | null;
  onClose: () => void;
}

function displayOrDash(value: string | undefined): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : "—";
}

export function RecordDetailDialog({
  record,
  onClose,
}: RecordDetailDialogProps) {
  return (
    <Dialog open={record !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        {record ? (
          <>
            <DialogHeader className="space-y-2 pr-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="muted">Row {record.sourceRowNumber}</Badge>
                {record.testCaseId ? (
                  <Badge variant="default" className="font-mono">
                    {record.testCaseId}
                  </Badge>
                ) : null}
                <ReadinessBadge readiness={record.readiness} />
              </div>
              <DialogTitle className="leading-snug">
                {record.title || `Imported Record (Row ${record.sourceRowNumber})`}
              </DialogTitle>
              <DialogDescription>
                Canonical normalized representation alongside every original
                column value from the source spreadsheet.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5">
              {/* Canonical Fields */}
              <section className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Normalized Test-Case Fields
                </h4>
                <div className="grid gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/45 p-4 text-sm sm:grid-cols-2">
                  <DetailField
                    label="Test Case ID"
                    value={displayOrDash(record.testCaseId)}
                  />
                  <DetailField
                    label="Priority"
                    value={displayOrDash(record.priority)}
                  />
                  <DetailField
                    label="Preconditions"
                    value={displayOrDash(record.preconditions)}
                    className="sm:col-span-2"
                  />
                  <DetailField
                    label="Test Data"
                    value={displayOrDash(record.testData)}
                  />
                  <DetailField
                    label="Tags"
                    value={
                      record.tags.length > 0 ? record.tags.join(", ") : "—"
                    }
                  />
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      Test Steps (Original Text Preserved)
                    </p>
                    <p className="whitespace-pre-line break-words rounded-md border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5 text-sm text-[var(--text-primary)]">
                      {displayOrDash(record.stepsOriginal)}
                    </p>
                    {record.steps.length > 1 ? (
                      <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-[var(--text-secondary)]">
                        {record.steps.map((step) => (
                          <li key={step.id}>{step.text}</li>
                        ))}
                      </ol>
                    ) : null}
                  </div>
                  <DetailField
                    label="Expected Result"
                    value={displayOrDash(record.expectedResult)}
                    className="sm:col-span-2"
                    preserveLines
                  />
                </div>
              </section>

              {/* Validation Issues */}
              <section className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Record Validation Issues ({record.validationIssues.length})
                </h4>
                {record.validationIssues.length === 0 ? (
                  <p className="text-sm text-[var(--text-secondary)]">
                    No validation issues detected for this record.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {record.validationIssues.map((issue) => (
                      <li
                        key={issue.id}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/45 p-3 text-sm"
                      >
                        <p className="font-medium text-[var(--text-primary)]">
                          {issue.message}
                        </p>
                        {issue.remediation ? (
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {issue.remediation}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Original Source Values */}
              <section className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Original Source Columns &amp; Values
                </h4>
                <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)]/70 text-[var(--text-secondary)]">
                        <th scope="col" className="px-3 py-2 font-semibold">
                          Source Column
                        </th>
                        <th scope="col" className="px-3 py-2 font-semibold">
                          Original Value
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]/60">
                      {Object.entries(record.sourceValues).map(([col, val]) => (
                        <tr key={col} className="align-top">
                          <td className="px-3 py-2 font-medium text-[var(--text-primary)] whitespace-nowrap">
                            {col}
                          </td>
                          <td className="px-3 py-2 whitespace-pre-line break-words text-[var(--text-secondary)]">
                            {displayOrDash(val)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onClose}>
                Close
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function DetailField({
  label,
  value,
  className,
  preserveLines = false,
}: {
  label: string;
  value: string;
  className?: string;
  preserveLines?: boolean;
}) {
  return (
    <div className={className}>
      <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
      <p
        className={`mt-0.5 break-words text-sm text-[var(--text-primary)] ${preserveLines ? "whitespace-pre-line" : ""}`}
      >
        {value}
      </p>
    </div>
  );
}
