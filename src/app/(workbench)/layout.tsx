import { WorkbenchLayout } from "@/components/layout/workbench-layout";

export default function WorkbenchGroupLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <WorkbenchLayout>{children}</WorkbenchLayout>;
}
