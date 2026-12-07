import { WorkbenchLayout } from "@/components/layout/workbench-layout";
import { AuthRoleGuard } from "@/features/auth/role-guard";

export default function WorkbenchGroupLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthRoleGuard role="user">
      <WorkbenchLayout>{children}</WorkbenchLayout>
    </AuthRoleGuard>
  );
}
