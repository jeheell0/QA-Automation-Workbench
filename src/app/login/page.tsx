import * as React from "react";
import type { Metadata } from "next";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = {
  title: "Login",
};

function LoginFormFallback() {
  return (
    <Card className="w-full max-w-md border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 backdrop-blur-md">
      <CardContent className="space-y-4 p-6">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-5 w-64" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense fallback={<LoginFormFallback />}>
      <LoginForm />
    </React.Suspense>
  );
}
