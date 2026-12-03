import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { HistoryWorkbench } from "@/features/history/history-workbench";
import { APP_ROUTES } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Execution History",
};

export default function HistoryPage() {
  return (
    <PageContainer className="space-y-8">
      <PageHeader
        title="Execution History"
        description="Review previous automation runs, inspect test outcomes, and open detailed execution reports."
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
