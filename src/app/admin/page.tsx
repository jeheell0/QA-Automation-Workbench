import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageContainer, PageHeader } from "@/components/layout/page-container";
import { WorkbenchLayout } from "@/components/layout/workbench-layout";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AuthRoleGuard } from "@/features/auth/role-guard";
import { getAuthServiceConfig } from "@/lib/env";
import { LOCAL_DEMO_ACCOUNTS } from "@/services/auth/auth-service";

export const metadata: Metadata = {
  title: "Admin Dashboard",
};

export default function AdminPage() {
  if (!getAuthServiceConfig().isLocalDemoMode) {
    notFound();
  }

  return (
    <AuthRoleGuard role="admin">
      <WorkbenchLayout>
        <PageContainer className="space-y-8">
          <PageHeader
            title="Administrator Dashboard"
            description="Local preview of the administrator side. No database or external authentication is used."
          />
          <Card>
            <CardHeader>
              <CardTitle>Demo accounts</CardTitle>
              <CardDescription>
                This fixed sample list is not saved and cannot invite real users.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {LOCAL_DEMO_ACCOUNTS.map(({ user }) => (
                <div
                  key={user.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] px-4 py-3"
                >
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">
                      {user.displayName}
                    </p>
                    <p className="text-sm text-[var(--text-secondary)]">
                      {user.identifier}
                    </p>
                  </div>
                  <Badge variant={user.role === "admin" ? "gold" : "emerald"}>
                    {user.role}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </PageContainer>
      </WorkbenchLayout>
    </AuthRoleGuard>
  );
}
