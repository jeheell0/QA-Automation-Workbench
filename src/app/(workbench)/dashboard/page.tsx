import type { Metadata } from "next";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { WorkbenchOverview } from "@/features/dashboard/workbench-overview";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <PageContainer className="space-y-8">
      <PageHeader
        title="QA Automation Dashboard"
        description="Manage your test workbooks, review execution history, and prepare browser-based quality checks from one workspace."
      />
      <WorkbenchOverview />
    </PageContainer>
  );
}
