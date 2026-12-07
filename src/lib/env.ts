import type { AuthIdentifierMode } from "../types/auth.ts";
import type { ExecutionMode } from "../types/automation.ts";

export interface PublicAppConfig {
  appName: string;
  executionMode: ExecutionMode;
  isSimulated: boolean;
}

export interface AuthServiceConfig {
  apiBaseUrl: string;
  isConfigured: boolean;
  identifierMode: AuthIdentifierMode;
  isLocalDemoMode: boolean;
}

export function isLocalDemoAuthEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production"
    && process.env.NEXT_PUBLIC_AUTH_MODE?.trim() !== "api"
  );
}

/**
 * Returns non-sensitive client-safe runtime configuration.
 * Secrets, credentials, and session tokens must never be read or stored here.
 */
export function getPublicAppConfig(): PublicAppConfig {
  const appName =
    process.env.NEXT_PUBLIC_APP_NAME?.trim() || "QA Automation Workbench";

  const rawMode = process.env.NEXT_PUBLIC_EXECUTION_MODE?.trim();
  const executionMode: ExecutionMode =
    rawMode === "playwright-worker" ? "playwright-worker" : "simulated";

  return {
    appName,
    executionMode,
    isSimulated: executionMode === "simulated",
  };
}

/**
 * Returns client-safe authentication endpoint configuration without secrets.
 */
export function getAuthServiceConfig(): AuthServiceConfig {
  const isLocalDemoMode = isLocalDemoAuthEnabled();
  const rawBase = process.env.NEXT_PUBLIC_AUTH_API_BASE_URL?.trim() ?? "";
  const apiBaseUrl = isLocalDemoMode ? "" : rawBase.replace(/\/+$/, "");

  const rawIdentifierMode =
    process.env.NEXT_PUBLIC_AUTH_IDENTIFIER_MODE?.trim();
  const identifierMode: AuthIdentifierMode =
    isLocalDemoMode || rawIdentifierMode === "email"
      ? "email"
      : "email-or-username";

  return {
    apiBaseUrl,
    isConfigured: isLocalDemoMode || apiBaseUrl.length > 0,
    identifierMode,
    isLocalDemoMode,
  };
}
