"use client";

import Link from "next/link";
import { FlaskConical, History, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { APP_ROUTES } from "@/lib/constants";

export interface HistoryEmptyStateProps {
  onLoadDemo: () => void;
}

export function HistoryEmptyState({ onLoadDemo }: HistoryEmptyStateProps) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center sm:px-10 sm:py-16">
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--nav-active-border)] bg-[var(--nav-active-bg)] text-[var(--nav-active-fg)]">
          <History className="h-7 w-7" aria-hidden="true" />
        </span>

        <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          No execution history yet
        </h2>

        <p className="mt-2 max-w-lg text-sm leading-relaxed text-[var(--text-secondary)]">
          Completed and attempted automation runs will appear here once
          execution is implemented and run records are available. Uploading a
          workbook does not automatically create an execution run.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button asChild>
            <Link href={APP_ROUTES.upload}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              Go to Upload
            </Link>
          </Button>

          <Button type="button" variant="secondary" onClick={onLoadDemo}>
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            Load Demo History
          </Button>
        </div>

        <p className="mt-4 max-w-md text-xs text-[var(--text-muted)]">
          Loading demo history populates explicitly labeled{" "}
          <span className="font-semibold text-[var(--text-secondary)]">
            SIMULATED DATA
          </span>{" "}
          examples for UI exploration only. No real browser tests or Zendesk
          actions are executed.
        </p>
      </CardContent>
    </Card>
  );
}
