import type { Metadata } from "next";
import { PageContainer } from "@/components/layout/page-container";
import { WorkbenchOverview } from "@/features/dashboard/workbench-overview";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <PageContainer className="space-y-8">
      <WorkbenchOverview />
    </PageContainer>
  );
}
