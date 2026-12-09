import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { HistoryWorkbench } from "@/features/history/history-workbench";
import { APP_ROUTES } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Test History",
};

export default function HistoryPage() {
  return (
    <PageContainer className="space-y-8">
      <PageHeader
        title="Test History"
        description="Review previous test runs, inspect case outcomes, and open detailed execution reports."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href={APP_ROUTES.dashboard}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Dashboard
            </Link>
          </Button>
        }
      />

      <HistoryWorkbench />
    </PageContainer>
  );
}
