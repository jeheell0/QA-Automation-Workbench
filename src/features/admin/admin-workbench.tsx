"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  fetchSystemStatus,
  type SystemStatus,
} from "@/services/system/system-status-service";

export function AdminWorkbench() {
  const [status, setStatus] = React.useState<SystemStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStatus(await fetchSystemStatus());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load system diagnostics.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetchSystemStatus()
      .then((next) => {
        if (active) {
          setStatus(next);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load system diagnostics.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      {/* Honest Authorization Disclosure */}
      <Alert variant="warning">
        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>Read-Only Diagnostics Mode</AlertTitle>
        <AlertDescription>
          Backend user authentication and role-based authorization are not yet
          implemented in this deployment. Privileged administrative mutations
          and user management controls are disabled rather than simulated.
        </AlertDescription>
      </Alert>

      {/* 1. System Overview */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Activity className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              System Overview
            </CardTitle>
            <CardDescription>
              Live non-secret health check from the workbench server and
              Playwright worker environment.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void refresh()}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Check System Connection
          </Button>
        </CardHeader>

        <CardContent>
          {loading && !status ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full rounded-lg" />
              ))}
            </div>
          ) : error ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>System Check Failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : status ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <OverviewMetric
                label="System Connection"
                value={
                  status.workbenchStatus === "ready"
                    ? "Connected & Ready"
                    : "Needs Attention"
                }
                ok={status.workbenchStatus === "ready"}
              />
              <OverviewMetric
                label="Playwright Worker"
                value={
                  status.worker.playwrightPackageAvailable
                    ? "Available"
                    : "Unavailable"
                }
                ok={status.worker.playwrightPackageAvailable}
              />
              <OverviewMetric
                label="Chromium Browser"
                value={
                  status.worker.chromiumInstalled
                    ? "Installed"
                    : "Missing Binary"
                }
                ok={status.worker.chromiumInstalled}
              />
              <OverviewMetric
                label="Execution Mode"
                value={
                  status.executionMode === "playwright-worker"
                    ? "Playwright Worker"
                    : "Local Workbench"
                }
                ok
              />
            </div>
          ) : null}
        </CardContent>
      </Card>

      {status ? (
        <>
          {/* 2. Execution Configuration */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">
                Execution Configuration
              </CardTitle>
              <CardDescription>
                Sanitized environment configuration reported by the server.
                Credentials, API keys, and session tokens are never exposed.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)]">
                <table className="w-full border-collapse text-left text-[13px] font-normal">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-secondary)]/70 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                      <th scope="col" className="px-3 py-2">
                        Setting
                      </th>
                      <th scope="col" className="px-3 py-2">
                        Current State
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]/70">
                    <tr>
                      <td className="px-3 py-2 text-[var(--text-primary)]">
                        Approved Target Origins
                      </td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">
                        {status.worker.allowedOrigins.length > 0
                          ? status.worker.allowedOrigins.join(", ")
                          : "None configured"}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 text-[var(--text-primary)]">
                        3-Attempt Repeat Policy
                      </td>
                      <td className="px-3 py-2">
                        <Badge
                          variant={
                            status.worker.allowRepeatAuthorized
                              ? "emerald"
                              : "gold"
                          }
                        >
                          {status.worker.allowRepeatAuthorized
                            ? "Enabled"
                            : "Disabled"}
                        </Badge>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 text-[var(--text-primary)]">
                        Test Step Preparation Mode
                      </td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">
                        {status.conversion.aiMode === "disabled"
                          ? "Deterministic rules only"
                          : status.conversion.aiCredentialsConfigured
                            ? "Deterministic-first + AI fallback configured"
                            : "Assisted mode (AI credentials not configured)"}
                        {" · "}
                        {status.conversion.browserMode === "strict"
                          ? "Strict browser checks"
                          : "Standard mapping"}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 text-[var(--text-primary)]">
                        Authentication Service
                      </td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">
                        {status.integrations.authConfigured
                          ? "Configured"
                          : "Not configured"}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2 text-[var(--text-primary)]">
                        Persistent Run History Store
                      </td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">
                        {status.integrations.historyBackendConfigured
                          ? "Connected"
                          : "Not connected (browser demo mode only)"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* 3. Access Management & Operational Diagnostics */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <Users
                    className="h-4 w-4 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  Access Management
                </CardTitle>
                <CardDescription>
                  Role and user administration status.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-[var(--text-secondary)]">
                <p>
                  User, team, and role management requires a connected backend
                  authentication and role-authorization service.
                </p>
                <Badge variant="muted">
                  Backend Authorization Not Connected
                </Badge>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold">
                  Operational Diagnostics
                </CardTitle>
                <CardDescription>
                  Last checked {new Date(status.checkedAt).toLocaleString()}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {status.diagnostics.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-lg border border-[var(--status-pass-border)] bg-[var(--status-pass-bg)] px-3 py-2.5 text-xs text-[var(--status-pass-fg)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      All checked worker and execution prerequisites are ready.
                    </span>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {status.diagnostics.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/40 px-3 py-2.5 text-xs text-[var(--text-secondary)]"
                      >
                        {item.severity === "warning" ? (
                          <AlertTriangle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-flaky-fg)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Info
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary)]"
                            aria-hidden="true"
                          />
                        )}
                        <span>{item.message}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}

function OverviewMetric({
  label,
  value,
  ok,
}: {
  label: string;
  value: string;
  ok: boolean;
}) {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)]/35 p-3.5">
      <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
      <p
        className={`mt-1 text-sm font-semibold ${
          ok ? "text-[var(--text-primary)]" : "text-[var(--status-flaky-fg)]"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
