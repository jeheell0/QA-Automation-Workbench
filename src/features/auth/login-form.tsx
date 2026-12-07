"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthSession } from "@/features/auth/auth-context";
import { getAuthServiceConfig } from "@/lib/env";
import { authService, validateSignInCredentials } from "@/services/auth";
import { LOCAL_DEMO_ACCOUNTS } from "@/services/auth/auth-service";
import type { AuthErrorCode } from "@/types";

type SubmissionFeedback =
  | {
      kind: "error" | "warning";
      code: AuthErrorCode;
      title: string;
      message: string;
    }
  | {
      kind: "success";
      title: string;
      message: string;
    };

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, setAuthenticatedUser } = useAuthSession();

  const isLocalDemoMode = getAuthServiceConfig().isLocalDemoMode;
  const isConfigured = authService.isConfigured();
  const identifierMode = authService.getIdentifierMode();

  const identifierInputId = React.useId();
  const identifierErrorId = React.useId();
  const passwordInputId = React.useId();
  const passwordErrorId = React.useId();

  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<{
    identifier?: string;
    password?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<SubmissionFeedback | null>(null);

  const submittingLockRef = React.useRef(false);

  const sessionExpiredFromQuery =
    searchParams.get("reason") === "session-expired";
  const nextPath = searchParams.get("next");

  React.useEffect(() => {
    if (session.status === "authenticated") {
      router.replace(
        session.user.role === "admin" ? "/admin" : "/dashboard",
      );
    }
  }, [router, session]);

  const showSessionExpiredNotice =
    !feedback &&
    (sessionExpiredFromQuery ||
      (session.status === "unauthenticated" &&
        session.reason === "session-expired"));

  const handleIdentifierChange = (value: string) => {
    setIdentifier(value);
    if (fieldErrors.identifier) {
      setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
    }
    if (feedback?.kind !== "success") {
      setFeedback(null);
    }
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    if (fieldErrors.password) {
      setFieldErrors((prev) => ({ ...prev, password: undefined }));
    }
    if (feedback?.kind !== "success") {
      setFeedback(null);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingLockRef.current || isSubmitting) {
      return;
    }

    const validation = validateSignInCredentials(
      { identifier, password },
      identifierMode,
    );

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setFeedback(null);
      return;
    }

    setFieldErrors({});
    setFeedback(null);
    submittingLockRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await authService.signIn(
        {
          identifier: validation.trimmedIdentifier,
          password,
        },
        { nextPath },
      );

      if (result.ok) {
        setPassword("");
        setAuthenticatedUser(result.user);
        setFeedback({
          kind: "success",
          title: "Signed in",
          message: `Authenticated as ${result.user.displayName || result.user.identifier}. Redirecting to your dashboard...`,
        });
        router.push(result.redirectTo);
        return;
      }

      if (result.code === "NOT_CONFIGURED") {
        setFeedback({
          kind: "warning",
          code: result.code,
          title: "Backend Authentication Not Configured",
          message: result.message,
        });
      } else if (result.code === "SERVICE_UNAVAILABLE") {
        setFeedback({
          kind: "warning",
          code: result.code,
          title: "Authentication Service Unavailable",
          message: result.message,
        });
      } else if (result.code === "SESSION_EXPIRED") {
        setFeedback({
          kind: "warning",
          code: result.code,
          title: "Session Expired",
          message: result.message,
        });
      } else {
        setFeedback({
          kind: "error",
          code: result.code,
          title:
            result.code === "INVALID_CREDENTIALS"
              ? "Sign-In Failed"
              : result.code === "NETWORK_ERROR"
                ? "Connection Error"
                : "Unexpected Error",
          message: result.message,
        });
      }
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-md border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 backdrop-blur-md">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[#00263A]">
              <Image
                src="/images/concentrix-logo.jpg"
                alt="Concentrix logo"
                width={36}
                height={36}
                className="h-9 w-9 object-contain"
                priority
              />
            </span>
            <span className="text-xs font-semibold tracking-tight text-[var(--text-secondary)]">
              QA Automation Workbench
            </span>
          </div>

          <Badge variant={isConfigured ? "emerald" : "gold"}>
            {isLocalDemoMode
              ? "Local Demo Mode"
              : isConfigured
                ? "Auth Endpoint Configured"
                : "Setup Required"}
          </Badge>
        </div>

        <div className="space-y-1 pt-1">
          <CardTitle className="text-2xl font-semibold tracking-tight">
            Welcome back
          </CardTitle>
          <CardDescription>
            Sign in to access your automation workspace.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {isLocalDemoMode ? (
          <Alert variant="warning">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Local demo accounts</AlertTitle>
            <AlertDescription>
              <p className="mb-2">
                No database is used. These temporary accounts are for local
                preview only:
              </p>
              {LOCAL_DEMO_ACCOUNTS.map(({ password: demoPassword, user }) => (
                <p key={user.id}>
                  {user.role === "admin" ? "Admin" : "User"}:{" "}
                  <code>{user.identifier}</code> / <code>{demoPassword}</code>
                </p>
              ))}
            </AlertDescription>
          </Alert>
        ) : null}

        {showSessionExpiredNotice ? (
          <Alert variant="warning">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Session Expired</AlertTitle>
            <AlertDescription>
              Your previous session has expired. Please sign in again to
              continue.
            </AlertDescription>
          </Alert>
        ) : null}

        <div aria-live="polite" aria-atomic="true">
          {feedback ? (
            <Alert
              variant={
                feedback.kind === "success"
                  ? "emerald"
                  : feedback.kind === "warning"
                    ? "warning"
                    : "destructive"
              }
            >
              {feedback.kind === "success" ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              ) : feedback.kind === "warning" ? (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
              )}
              <AlertTitle>{feedback.title}</AlertTitle>
              <AlertDescription>{feedback.message}</AlertDescription>
            </Alert>
          ) : null}
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={identifierInputId}>
              {identifierMode === "email"
                ? "Email address"
                : "Email or username"}
            </Label>
            <Input
              id={identifierInputId}
              name="identifier"
              type={identifierMode === "email" ? "email" : "text"}
              autoComplete={identifierMode === "email" ? "email" : "username"}
              placeholder={
                identifierMode === "email"
                  ? "name@company.com"
                  : "name@company.com or username"
              }
              value={identifier}
              onChange={(e) => handleIdentifierChange(e.target.value)}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.identifier)}
              aria-describedby={
                fieldErrors.identifier ? identifierErrorId : undefined
              }
              required
            />
            {fieldErrors.identifier ? (
              <p
                id={identifierErrorId}
                role="alert"
                className="text-xs font-medium text-[var(--status-fail-fg)]"
              >
                {fieldErrors.identifier}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={passwordInputId}>Password</Label>
            <div className="relative">
              <Input
                id={passwordInputId}
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => handlePasswordChange(e.target.value)}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password ? passwordErrorId : undefined
                }
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isSubmitting}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] disabled:pointer-events-none disabled:opacity-50"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password ? (
              <p
                id={passwordErrorId}
                role="alert"
                className="text-xs font-medium text-[var(--status-fail-fg)]"
              >
                {fieldErrors.password}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in...
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Sign In
              </>
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="flex-col gap-3">
        {!isConfigured ? (
          <p className="text-center text-xs text-[var(--text-muted)]">
            Authentication endpoint not yet connected. Configure{" "}
            <code className="font-mono text-[11px]">
              NEXT_PUBLIC_AUTH_API_BASE_URL
            </code>{" "}
            when the backend service is ready.
          </p>
        ) : null}
      </CardFooter>
    </Card>
  );
}
