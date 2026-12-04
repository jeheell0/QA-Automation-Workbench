"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Eye,
  FileWarning,
  FlaskConical,
  Info,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ExecutionModeBadge } from "@/features/history/execution-mode-badge";
import { useHistoryRuns } from "@/features/history/use-history-runs";
import { APP_ROUTES } from "@/lib/constants";
import {
  deriveRunOutcomeSummary,
  formatHistoryDuration,
  formatHistoryTimestamp,
} from "@/services/history";
import type { HistoryTestResult } from "@/types";

export interface RunDetailViewProps {
  runId: string;
}

function displayText(value?: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : "Not available";
}

export function RunDetailView({ runId }: RunDetailViewProps) {
  const { runs, isHydrated } = useHistoryRuns();
  const [selectedResult, setSelectedResult] =
    React.useState<HistoryTestResult | null>(null);

  if (!isHydrated) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading run details">
        <Skeleton className="h-10 w-64" />
        <Card>
          <CardContent className="space-y-3 p-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  const run = runs.find((item) => item.runId === runId) ?? null;

  if (!run) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)]/80 pb-5">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Run not found
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              No execution record matches{" "}
              <code className="rounded bg-[var(--surface-secondary)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-primary)]">
                {runId}
              </code>
              .
            </p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href={APP_ROUTES.history}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to History
            </Link>
          </Button>
        </div>

        <Card>
          <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)]">
              <FileWarning className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              Run not found
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
              This run ID may not exist, or simulated demo history may have been
              cleared.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Button asChild>
                <Link href={APP_ROUTES.history}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back to History
                </Link>
              </Button>
              <Button variant="secondary" asChild>
                <Link href={APP_ROUTES.dashboard}>Go to Dashboard</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const outcomeSummary = deriveRunOutcomeSummary(run);
  const testResults = run.testResults ?? [];

  return (
    <div className="space-y-6">
      {/* Detail Header */}
      <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)]/80 pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
              {run.runId}
            </span>
            <StatusBadge status={run.runStatus} />
            <ExecutionModeBadge mode={run.executionMode} />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            {run.runName || run.sourceFileName || `Run ${run.runId}`}
          </h1>

          {run.runName && run.sourceFileName ? (
            <p className="font-mono text-xs text-[var(--text-secondary)]">
              Source workbook: {run.sourceFileName}
            </p>
          ) : null}
        </div>

        <Button variant="outline" size="sm" asChild className="self-start">
          <Link href={APP_ROUTES.history}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to History
          </Link>
        </Button>
      </div>

      {/* Simulated Banner */}
      {run.executionMode === "SIMULATED" ? (
        <Alert variant="default" className="border-[var(--gold-badge-border)]">
          <FlaskConical className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>SIMULATED DATA — Illustrative Example Record</AlertTitle>
          <AlertDescription>
            This record was loaded via Demo History for UI preview only. No real
            Playwright browser execution or Zendesk interaction occurred, and no
            screenshots or trace artifacts exist.
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Run Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Run Overview</CardTitle>
          <CardDescription>
            Execution metadata recorded for this run. Unavailable fields are
            explicitly marked.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <OverviewField
              label="Start Time"
              value={
                run.startedAt
                  ? formatHistoryTimestamp(run.startedAt)
                  : "Not available"
              }
              mono
            />
            <OverviewField
              label="Completion Time"
              value={
                run.completedAt
                  ? formatHistoryTimestamp(run.completedAt)
                  : "Not available"
              }
              mono
            />
            <OverviewField
              label="Duration"
              value={
                run.durationMs !== undefined
                  ? formatHistoryDuration(run.durationMs)
                  : "Not available"
              }
              mono
            />
            <OverviewField
              label="Source Workbook"
              value={displayText(run.sourceFileName)}
              mono
            />
            <OverviewField
              label="Target Application"
              value={displayText(run.targetApplication)}
            />
            <OverviewField
              label="Target Environment"
              value={displayText(run.targetEnvironment)}
            />
            <OverviewField
              label="Browser"
              value={displayText(run.browserName)}
            />
            <OverviewField
              label="Run Status / Mode"
              value={`${run.runStatus} · ${run.executionMode}`}
            />
          </dl>

          {run.runNotes ? (
            <div className="mt-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/50 p-3.5 text-sm text-[var(--text-secondary)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Run Notes
              </p>
              <p className="mt-1">{run.runNotes}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Test Outcome Summary */}
      <section aria-label="Test outcome summary" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Test Outcome Summary
          </h2>
          <Badge variant="muted">
            {outcomeSummary.source === "test_results"
              ? "Derived from individual test results"
              : "Stored run summary counts (no detailed rows)"}
          </Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <OutcomeCountCard
            label="Total Tests"
            value={outcomeSummary.totalTests}
          />
          <OutcomeCountCard
            label="Passed"
            value={outcomeSummary.passedCount}
            valueClass="text-[var(--status-pass-fg)]"
          />
          <OutcomeCountCard
            label="Failed"
            value={outcomeSummary.failedCount}
            valueClass="text-[var(--status-fail-fg)]"
          />
          <OutcomeCountCard
            label="Flaky"
            value={outcomeSummary.flakyCount}
            valueClass="text-[var(--status-flaky-fg)]"
          />
          <OutcomeCountCard
            label="Cannot Run"
            value={outcomeSummary.cannotRunCount}
            valueClass="text-[var(--status-cannot-run-fg)]"
          />
        </div>
      </section>

      {/* Individual Test Results */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base">Individual Test Results</CardTitle>
            <CardDescription>
              Recorded test-case observations and outcome classifications for
              this run.
            </CardDescription>
          </div>
          <Badge variant="muted">
            {testResults.length} row{testResults.length === 1 ? "" : "s"}
          </Badge>
        </CardHeader>

        <CardContent>
          {testResults.length === 0 ? (
            <Alert variant="emerald">
              <Info className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>No individual test results recorded</AlertTitle>
              <AlertDescription>
                This run has not produced detailed per-test observations yet.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
              <table className="w-full min-w-[840px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)]/70 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">
                      Test Case ID
                    </th>
                    <th scope="col" className="px-4 py-3 min-w-[160px]">
                      Test Case Title
                    </th>
                    <th scope="col" className="px-4 py-3 min-w-[160px]">
                      Expected Result
                    </th>
                    <th scope="col" className="px-4 py-3 min-w-[180px]">
                      Actual Observation
                    </th>
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">
                      Duration
                    </th>
                    <th scope="col" className="px-4 py-3 min-w-[160px]">
                      Error Details
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right whitespace-nowrap"
                    >
                      Inspect
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]/70">
                  {testResults.map((item) => (
                    <tr
                      key={item.id}
                      className="align-top transition-colors hover:bg-[var(--surface-secondary)]/35"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-medium text-[var(--text-primary)] whitespace-nowrap">
                        {item.testCaseId}
                      </td>
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        <div className="line-clamp-2 break-words">
                          {item.testCaseTitle}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        <div className="line-clamp-3 break-words">
                          {item.expectedResult}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        <div className="line-clamp-3 break-words">
                          {item.actualObservation || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[var(--text-secondary)] whitespace-nowrap">
                        {formatHistoryDuration(item.durationMs)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--status-fail-fg)]">
                        <div className="line-clamp-3 break-words">
                          {item.errorDetails || (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedResult(item)}
                          aria-label={`Inspect ${item.testCaseId}`}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Details
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Result Detail Dialog */}
      <Dialog
        open={selectedResult !== null}
        onOpenChange={(open) => !open && setSelectedResult(null)}
      >
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
          {selectedResult ? (
            <>
              <DialogHeader className="space-y-2 pr-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default" className="font-mono">
                    {selectedResult.testCaseId}
                  </Badge>
                  <StatusBadge status={selectedResult.status} />
                  {run.executionMode === "SIMULATED" ? (
                    <ExecutionModeBadge mode={run.executionMode} />
                  ) : null}
                </div>
                <DialogTitle>{selectedResult.testCaseTitle}</DialogTitle>
                <DialogDescription>
                  Duration:{" "}
                  {formatHistoryDuration(selectedResult.durationMs)} · Executed:{" "}
                  {formatHistoryTimestamp(selectedResult.executedAt)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Expected Result
                  </p>
                  <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/45 p-3 text-[var(--text-primary)]">
                    {selectedResult.expectedResult}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Actual Result / Observation
                  </p>
                  <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/45 p-3 text-[var(--text-primary)]">
                    {selectedResult.actualObservation || "Not available"}
                  </p>
                </div>

                {selectedResult.errorDetails ? (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Error Details
                    </p>
                    <p className="rounded-lg border border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] p-3 text-[var(--status-fail-fg)]">
                      {selectedResult.errorDetails}
                    </p>
                  </div>
                ) : null}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setSelectedResult(null)}
                >
                  Close
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OverviewField({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-xs font-medium text-[var(--text-muted)]">{label}</dt>
      <dd
        className={`break-words text-sm text-[var(--text-primary)] ${mono ? "font-mono text-xs" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}

function OutcomeCountCard({
  label,
  value,
  valueClass = "text-[var(--text-primary)]",
}: {
  label: string;
  value: number;
  valueClass?: string;
}) {
  return (
    <Card>
      <CardContent className="space-y-1 p-4">
        <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
        <p className={`text-2xl font-semibold tracking-tight ${valueClass}`}>
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
