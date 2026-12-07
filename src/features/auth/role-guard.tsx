"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/features/auth/auth-context";

type AuthenticatedRole = "admin" | "user";

export function AuthRoleGuard({
  role,
  children,
}: {
  role: AuthenticatedRole;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { session, isChecking, isConfigured } = useAuthSession();

  React.useEffect(() => {
    if (isChecking) {
      return;
    }
    if (!isConfigured || session.status !== "authenticated") {
      router.replace("/login");
      return;
    }
    if (session.user.role !== role) {
      router.replace(
        session.user.role === "admin" ? "/admin" : "/dashboard",
      );
    }
  }, [isChecking, isConfigured, role, router, session]);

  if (
    !isConfigured
    || isChecking
    || session.status !== "authenticated"
    || session.user.role !== role
  ) {
    return (
      <div
        className="flex min-h-[50vh] items-center justify-center px-6 text-sm text-[var(--text-secondary)]"
        role="status"
      >
        Checking your demo account...
      </div>
    );
  }
  return <>{children}</>;
}
