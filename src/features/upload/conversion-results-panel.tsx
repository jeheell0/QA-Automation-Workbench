"use client";

import * as React from "react";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Download,
  LoaderCircle,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  Locator,
  PlannedAction,
} from "../../../apps/worker/src/conversion/types/conversion.types.ts";
import type {
  ConversionStatus,
  ConvertedTestCase,
  WorkbookConversionResult,
} from "@/services/upload/conversion-service";
import type {
  WorkbookAutomationResult,
  WorkflowCaseResult,
  WorkflowStatus,
} from "@/services/upload/automation-service";

interface ConversionResultsPanelProps {
  result: WorkbookConversionResult;
  isAutomating: boolean;
  automationError: string | null;
  automationResult: WorkbookAutomationResult | null;
  onProceedAutomation: () => void;
}

type ResultsTab = "ready" | "clarification";

const STATUS_STYLES: Record<ConversionStatus, string> = {
  READY: "border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] text-[var(--status-pass-fg)]",
  NEEDS_CLARIFICATION: "border-[var(--status-flaky-border)] bg-[var(--status-flaky-bg)] text-[var(--status-flaky-fg)]",
  UNSUPPORTED: "border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)]",
  INVALID: "border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)]",
  CONVERSION_ERROR: "border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)]",
  SKIPPED_ALREADY_PASSED: "border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]",
};

const WORKFLOW_STATUS_STYLES: Record<WorkflowStatus, string> = {
  PASS: "border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] text-[var(--status-pass-fg)]",
  FAIL: "border-[var(--status-fail-border)] bg-[var(--status-fail-bg)] text-[var(--status-fail-fg)]",
  FLAKY: "border-[var(--status-flaky-border)] bg-[var(--status-flaky-bg)] text-[var(--status-flaky-fg)]",
  "CANNOT RUN": "border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]",
};

function statusLabel(status: ConversionStatus): string {
  if (status === "NEEDS_CLARIFICATION") return "Needs clarification";
  if (status === "SKIPPED_ALREADY_PASSED") return "Already passed";
  return status.replaceAll("_", " ");
}

function actionTypeLabel(type: PlannedAction["type"]): string {
  return type
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (first) => first.toLocaleUpperCase());
}

function locatorLabel(locator: Locator): string {
  const accessibleName = locator.name ? ` "${locator.name}"` : "";
  const exact = locator.exact ? " (exact)" : "";
  return `${locator.strategy}${accessibleName}${exact}: ${locator.value}`;
}

function actionDetails(action: PlannedAction): string {
  switch (action.type) {
    case "navigate":
      return action.url;
    case "click":
    case "check":
    case "uncheck":
    case "hover":
      return locatorLabel(action.locator);
    case "fill":
    case "select":
      return `${locatorLabel(action.locator)} → ${JSON.stringify(action.value)}`;
    case "press":
      return `${locatorLabel(action.locator)} → ${action.key}`;
    case "waitFor":
      return `Wait for ${action.state}: ${locatorLabel(action.locator)}`;
    case "sendMessage":
      return `${action.transport}: ${action.message}`;
    case "expectResponse":
      return `${action.match} response: ${action.expectedText}`;
    case "unsupported":
      return action.reason;
  }
}

function TestCaseHeading({ testCase }: { testCase: ConvertedTestCase }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h3 className="font-mono text-sm font-semibold text-[var(--text-primary)]">
          {testCase.testCaseId}
        </h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {testCase.sourceSheet} · Row {testCase.sourceRow}
        </p>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {testCase.scenario || "No scenario provided"}
        </p>
      </div>
      <Badge className={STATUS_STYLES[testCase.status]}>
        {statusLabel(testCase.status)}
      </Badge>
    </div>
  );
}

function ReadyCaseCard({ testCase }: { testCase: ConvertedTestCase }) {
  return (
    <article className="space-y-4 rounded-lg border border-[var(--border-subtle)] p-4">
      <TestCaseHeading testCase={testCase} />
      <div>
        <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          Playwright actions ({testCase.actions.length})
        </h4>
        {testCase.actions.length > 0 ? (
          <ol className="space-y-3">
            {testCase.actions.map((action, index) => (
              <li
                key={`${testCase.testCaseId}-action-${index}`}
                className="flex gap-3 rounded-md bg-[var(--surface-secondary)]/60 p-3"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)]">
                  {index + 1}
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
                      {actionTypeLabel(action.type)}
                    </Badge>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {action.description}
                    </p>
                  </div>
                  <p className="break-words text-xs text-[var(--text-secondary)]">
                    {actionDetails(action)}
                  </p>
                  {action.sourceStep ? (
                    <p className="break-words text-xs text-[var(--text-muted)]">
                      Source step: {action.sourceStep}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-[var(--text-muted)]">
            No Playwright actions were generated for this READY case.
          </p>
        )}
      </div>
      {testCase.assertions.length > 0 ? (
        <div className="border-t border-[var(--border-subtle)] pt-3">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Playwright checks
          </h4>
          <ol className="list-inside list-decimal space-y-1 text-sm text-[var(--text-secondary)]">
            {testCase.assertions.map((assertion, index) => (
              <li key={`${testCase.testCaseId}-assertion-${index}`}>
                {assertion.description}
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </article>
  );
}

function ClarificationCaseCard({ testCase }: { testCase: ConvertedTestCase }) {
  return (
    <article className="space-y-3 rounded-lg border border-[var(--border-subtle)] p-4">
      <TestCaseHeading testCase={testCase} />
      {testCase.clarificationQuestions.length > 0 ? (
        <ul className="list-inside list-disc space-y-1 text-sm text-[var(--text-secondary)]">
          {testCase.clarificationQuestions.map((question, index) => (
            <li key={`${testCase.testCaseId}-question-${index}`}>{question}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--text-muted)]">
          No clarification details were provided.
        </p>
      )}
    </article>
  );
}

function WorkflowCaseCard({ testCase }: { testCase: WorkflowCaseResult }) {
  return (
    <article className="space-y-3 rounded-lg border border-[var(--border-subtle)] p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h4 className="font-mono text-sm font-semibold text-[var(--text-primary)]">
            {testCase.testCaseId}
          </h4>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {testCase.sourceSheet} · Row {testCase.sourceRow} · {testCase.disposition.replaceAll("_", " ")}
          </p>
        </div>
        <Badge className={WORKFLOW_STATUS_STYLES[testCase.status]}>{testCase.status}</Badge>
      </div>
      <p className="text-sm text-[var(--text-secondary)]">{testCase.actualResult}</p>
      {testCase.remarks ? (
        <p className="text-xs text-[var(--text-muted)]">{testCase.remarks}</p>
      ) : null}
      {testCase.attempts.length > 0 ? (
        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
          {testCase.attempts.map((attempt) => (
            <div
              key={`${testCase.testCaseId}-attempt-${attempt.attempt}`}
              className="rounded-md bg-[var(--surface-secondary)]/60 p-3"
            >
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Attempt {attempt.attempt}: {attempt.status}
              </p>
              {attempt.actions.map((step) => (
                <p
                  key={`action-${step.index}`}
                  className="mt-1 break-words text-xs text-[var(--text-secondary)]"
                >
                  {step.status} · {step.detail}
                </p>
              ))}
              {attempt.assertions.map((step) => (
                <p
                  key={`assertion-${step.index}`}
                  className="mt-1 break-words text-xs text-[var(--text-secondary)]"
                >
                  {step.status} · {step.detail}
                </p>
              ))}
              {attempt.errors.map((error, index) => (
                <p
                  key={`${testCase.testCaseId}-attempt-${attempt.attempt}-error-${index}`}
                  className="mt-1 text-xs text-[var(--status-fail-fg)]"
                >
                  {error}
                </p>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </article>
  );
}

function AutomationResults({ result }: { result: WorkbookAutomationResult }) {
  return (
    <section className="space-y-4 border-t border-[var(--border-subtle)] pt-5" aria-labelledby="automation-results-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 id="automation-results-title" className="text-sm font-semibold text-[var(--text-primary)]">
            Automation Results
          </h3>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Completed {new Date(result.generatedAt).toLocaleString()} · {result.cases.length} workbook rows processed
          </p>
        </div>
        <Button asChild variant="outline">
          <a href={result.workbookUrl} download={result.outputFileName}>
            <Download aria-hidden="true" />
            Download updated workbook
          </a>
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Automation outcome summary">
        {(["PASS", "FAIL", "FLAKY", "CANNOT RUN"] as const).map((status) => (
          <div key={status} className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/50 p-3">
            <p className="text-xs text-[var(--text-muted)]">{status}</p>
            <p className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
              {result.counts[status]}
            </p>
          </div>
        ))}
      </div>
      {result.alreadyPassed > 0 ? (
        <p className="text-xs text-[var(--text-muted)]">
          {result.alreadyPassed} case{result.alreadyPassed === 1 ? "" : "s"} were already passed and were not re-executed.
        </p>
      ) : null}
      <div className="space-y-3">
        {result.cases.map((testCase) => (
          <WorkflowCaseCard
            key={`${testCase.sourceSheet}-${testCase.testCaseId}-${testCase.sourceRow}`}
            testCase={testCase}
          />
        ))}
      </div>
    </section>
  );
}

export function ConversionResultsPanel({
  result,
  isAutomating,
  automationError,
  automationResult,
  onProceedAutomation,
}: ConversionResultsPanelProps) {
  const [activeTab, setActiveTab] = React.useState<ResultsTab>("ready");
  const readyCases = result.testCases.filter((testCase) => testCase.status === "READY");
  const clarificationCases = result.testCases.filter(
    (testCase) => testCase.status === "NEEDS_CLARIFICATION",
  );
  const otherNonReadyCases = result.testCases.filter(
    (testCase) => testCase.status !== "READY" && testCase.status !== "NEEDS_CLARIFICATION",
  );
  const nonReadyCount = result.testCases.length - readyCases.length;

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div>
          <CardTitle className="text-base">Pipeline &amp; Conversion Results</CardTitle>
          <CardDescription className="mt-1">
            {result.pipeline.totalTestCases} cases processed from {result.sourceFileName}.
            Review the planned actions and readiness before proceeding.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Conversion status summary">
          <Badge className={STATUS_STYLES.READY}>
            {result.summary.convertedReady} ready
          </Badge>
          <Badge className={STATUS_STYLES.NEEDS_CLARIFICATION}>
            {result.summary.needsClarification} need clarification
          </Badge>
          {result.summary.unsupported > 0 ? (
            <Badge className={STATUS_STYLES.UNSUPPORTED}>
              {result.summary.unsupported} unsupported
            </Badge>
          ) : null}
          {result.summary.invalid > 0 ? (
            <Badge className={STATUS_STYLES.INVALID}>
              {result.summary.invalid} invalid
            </Badge>
          ) : null}
          {result.summary.conversionErrors > 0 ? (
            <Badge className={STATUS_STYLES.CONVERSION_ERROR}>
              {result.summary.conversionErrors} conversion errors
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div
          className="flex gap-2 border-b border-[var(--border-subtle)]"
          role="tablist"
          aria-label="Conversion result categories"
        >
          <button
            id="ready-results-tab"
            type="button"
            role="tab"
            aria-selected={activeTab === "ready"}
            aria-controls="ready-results-panel"
            onClick={() => setActiveTab("ready")}
            className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-primary)] ${
              activeTab === "ready"
                ? "border-[var(--gold-primary)] text-[var(--text-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Ready ({readyCases.length})
          </button>
          <button
            id="clarification-results-tab"
            type="button"
            role="tab"
            aria-selected={activeTab === "clarification"}
            aria-controls="clarification-results-panel"
            onClick={() => setActiveTab("clarification")}
            className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-primary)] ${
              activeTab === "clarification"
                ? "border-[var(--gold-primary)] text-[var(--text-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Needs clarification ({result.summary.needsClarification})
          </button>
        </div>

        {activeTab === "ready" ? (
          <div
            id="ready-results-panel"
            role="tabpanel"
            aria-labelledby="ready-results-tab"
            className="space-y-3"
          >
            {readyCases.length > 0 ? (
              readyCases.map((testCase) => (
                <ReadyCaseCard
                  key={`${testCase.sourceSheet}-${testCase.testCaseId}-${testCase.sourceRow}`}
                  testCase={testCase}
                />
              ))
            ) : (
              <p className="rounded-lg border border-dashed border-[var(--border-subtle)] p-6 text-center text-sm text-[var(--text-muted)]">
                No READY cases yet. Review the Needs clarification tab for cases
                that need updates before automation.
              </p>
            )}
          </div>
        ) : (
          <div
            id="clarification-results-panel"
            role="tabpanel"
            aria-labelledby="clarification-results-tab"
            className="space-y-5"
          >
            {clarificationCases.length > 0 ? (
              <div className="space-y-3">
                {clarificationCases.map((testCase) => (
                  <ClarificationCaseCard
                    key={`${testCase.sourceSheet}-${testCase.testCaseId}-${testCase.sourceRow}`}
                    testCase={testCase}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">
                No cases need clarification.
              </p>
            )}
            {otherNonReadyCases.length > 0 ? (
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Other cases that cannot proceed ({otherNonReadyCases.length})
                </h3>
                {otherNonReadyCases.map((testCase) => (
                  <ClarificationCaseCard
                    key={`${testCase.sourceSheet}-${testCase.testCaseId}-${testCase.sourceRow}`}
                    testCase={testCase}
                  />
                ))}
              </div>
            ) : null}
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-[var(--text-secondary)]">
            {isAutomating ? (
              <span className="inline-flex items-center gap-2" role="status">
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                Converting instructions, running browser automation, and updating the workbook…
              </span>
            ) : automationResult ? (
              <span className="inline-flex items-center gap-2" role="status">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Automation is complete. Review the outcomes and download the updated workbook.
              </span>
            ) : (
              <span>
                {result.summary.convertedReady} READY case
                {result.summary.convertedReady === 1 ? "" : "s"} can proceed.
                Review the planned actions above before continuing.
              </span>
            )}
          </div>
          <Button
            type="button"
            disabled={result.summary.convertedReady === 0 || isAutomating || automationResult !== null}
            onClick={onProceedAutomation}
          >
            {isAutomating ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : automationResult ? (
              <CheckCircle2 aria-hidden="true" />
            ) : (
              <ArrowRight aria-hidden="true" />
            )}
            {isAutomating
              ? "Running Automation"
              : automationResult
                ? "Automation Complete"
                : "Proceed with Automation"}
          </Button>
        </div>
        {automationError ? (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Automation Failed</AlertTitle>
            <AlertDescription>{automationError}</AlertDescription>
          </Alert>
        ) : null}
        {automationResult ? <AutomationResults result={automationResult} /> : null}
        {nonReadyCount > 0 && result.summary.convertedReady === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            The proceed button becomes available when at least one test case has
            READY status.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
