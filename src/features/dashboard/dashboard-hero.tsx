import Link from "next/link";
import { History, Sparkles, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { APP_ROUTES } from "@/lib/constants";

export function DashboardHero() {
  return (
    <section
      aria-labelledby="workbench-hero-title"
      className="workbench-hero-bg relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] p-6 shadow-[var(--card-shadow)] sm:p-8"
    >
      <div className="relative z-10 max-w-2xl space-y-4">
        <Badge variant="gold">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          QA Automation Workbench
        </Badge>
        <h2
          id="workbench-hero-title"
          className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl"
        >
          Your QA automation workspace
        </h2>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
          Upload and review your Excel test cases, then track automation runs
          and their results as execution capabilities become available.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button asChild>
            <Link href={APP_ROUTES.upload}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload Test Cases
            </Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href={APP_ROUTES.history}>
              <History className="h-4 w-4" aria-hidden="true" />
              View Execution History
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
