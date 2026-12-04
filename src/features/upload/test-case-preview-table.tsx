"use client";

import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ReadinessBadge } from "@/features/upload/readiness-badge";
import type { ColumnMapping, ImportedTestCase } from "@/types";

export interface TestCasePreviewTableProps {
  records: readonly ImportedTestCase[];
  mapping: ColumnMapping;
  onInspectRecord: (recordId: string) => void;
}

function displayOrDash(value: string | undefined): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : "—";
}

export function TestCasePreviewTable({
  records,
  mapping,
  onInspectRecord,
}: TestCasePreviewTableProps) {
  const showPreconditions =
    mapping.preconditions !== null ||
    records.some((r) => Boolean(r.preconditions));
  const showPriority =
    mapping.priority !== null || records.some((r) => Boolean(r.priority));

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="text-base">Imported Test Cases Preview</CardTitle>
          <CardDescription>
            Normalized records ready for review. Inspect any row to view all
            original source columns and validation details.
          </CardDescription>
        </div>
        <Badge variant="muted">
          {records.length} record{records.length === 1 ? "" : "s"}
        </Badge>
      </CardHeader>

      <CardContent>
        {records.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-secondary)]">
            No usable data rows were found under the selected header row.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)]/70 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    Test Case ID
                  </th>
                  <th scope="col" className="px-4 py-3 min-w-[180px]">
                    Test Case Title
                  </th>
                  {showPreconditions ? (
                    <th scope="col" className="px-4 py-3 min-w-[140px]">
                      Preconditions
                    </th>
                  ) : null}
                  <th scope="col" className="px-4 py-3 min-w-[220px]">
                    Test Steps
                  </th>
                  <th scope="col" className="px-4 py-3 min-w-[180px]">
                    Expected Result
                  </th>
                  {showPriority ? (
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">
                      Priority
                    </th>
                  ) : null}
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    Readiness
                  </th>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    Validation Issues
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 text-right whitespace-nowrap"
                  >
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]/70">
                {records.map((record) => {
                  const issueCount = record.validationIssues.length;
                  return (
                    <tr
                      key={record.id}
                      className="align-top transition-colors hover:bg-[var(--surface-secondary)]/35"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-[var(--text-primary)] whitespace-nowrap">
                        <div>{displayOrDash(record.testCaseId)}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          Row {record.sourceRowNumber}
                        </div>
                      </td>

                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        <div className="line-clamp-3 break-words">
                          {displayOrDash(record.title)}
                        </div>
                      </td>

                      {showPreconditions ? (
                        <td className="px-4 py-3 text-[var(--text-secondary)]">
                          <div className="line-clamp-3 break-words">
                            {displayOrDash(record.preconditions)}
                          </div>
                        </td>
                      ) : null}

                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        <div className="line-clamp-4 whitespace-pre-line break-words">
                          {displayOrDash(record.stepsOriginal)}
                        </div>
                      </td>

                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        <div className="line-clamp-3 whitespace-pre-line break-words">
                          {displayOrDash(record.expectedResult)}
                        </div>
                      </td>

                      {showPriority ? (
                        <td className="px-4 py-3 whitespace-nowrap text-[var(--text-secondary)]">
                          {displayOrDash(record.priority)}
                        </td>
                      ) : null}

                      <td className="px-4 py-3 whitespace-nowrap">
                        <ReadinessBadge readiness={record.readiness} />
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {issueCount > 0 ? (
                          <Badge variant="gold">
                            {issueCount} issue{issueCount === 1 ? "" : "s"}
                          </Badge>
                        ) : (
                          <span className="text-xs text-[var(--text-muted)]">
                            None
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onInspectRecord(record.id)}
                          aria-label={`Inspect row ${record.sourceRowNumber}${record.testCaseId ? ` (${record.testCaseId})` : ""}`}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
