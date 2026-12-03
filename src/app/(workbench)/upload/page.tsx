import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { WorkbookUploadWorkbench } from "@/features/upload/workbook-upload-workbench";
import { APP_ROUTES } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Upload Workbook",
};

export default function UploadPage() {
  return (
    <PageContainer className="space-y-8">
      <PageHeader
        title="Workbook Upload"
        description="Import your test cases, validate the workbook structure, and review the records before preparing them for browser automation."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href={APP_ROUTES.dashboard}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Dashboard
            </Link>
          </Button>
        }
      />

      <WorkbookUploadWorkbench />
    </PageContainer>
  );
}
