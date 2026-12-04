"use client";

import * as React from "react";
import { authService } from "@/services/auth";
import type { AuthSessionState, AuthUser, SignOutResult } from "@/types";

export interface AuthSessionContextValue {
  session: AuthSessionState;
  isChecking: boolean;
  isConfigured: boolean;
  refreshSession: () => Promise<AuthSessionState>;
  setAuthenticatedUser: (user: AuthUser) => void;
  signOut: () => Promise<SignOutResult>;
}

const DEFAULT_UNCONFIGURED_SESSION: AuthSessionState = {
  status: "unconfigured",
  user: null,
  message: "Backend authentication endpoint is not configured.",
};

const AuthSessionContext = React.createContext<AuthSessionContextValue | null>(
  null,
);

export function AuthSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const isConfigured = authService.isConfigured();

  const [session, setSession] = React.useState<AuthSessionState>(() =>
    isConfigured
      ? { status: "unauthenticated", user: null, reason: "none" }
      : DEFAULT_UNCONFIGURED_SESSION,
  );
  const [isChecking, setIsChecking] = React.useState<boolean>(isConfigured);

  const refreshSession = React.useCallback(async (): Promise<AuthSessionState> => {
    if (!isConfigured) {
      setSession(DEFAULT_UNCONFIGURED_SESSION);
      setIsChecking(false);
      return DEFAULT_UNCONFIGURED_SESSION;
    }

    setIsChecking(true);
    try {
      const next = await authService.getSession();
      setSession(next);
      return next;
    } finally {
      setIsChecking(false);
    }
  }, [isConfigured]);

  React.useEffect(() => {
    if (!isConfigured) {
      return;
    }
    let active = true;
    authService
      .getSession()
      .then((next) => {
        if (active) {
          setSession(next);
        }
      })
      .finally(() => {
        if (active) {
          setIsChecking(false);
        }
      });
    return () => {
      active = false;
    };
  }, [isConfigured]);

  const setAuthenticatedUser = React.useCallback((user: AuthUser) => {
    setSession({ status: "authenticated", user });
  }, []);

  const signOut = React.useCallback(async (): Promise<SignOutResult> => {
    const result = await authService.signOut();
    if (result.ok) {
      setSession({
        status: "unauthenticated",
        user: null,
        reason: "signed-out",
      });
    }
    return result;
  }, []);

  const value = React.useMemo<AuthSessionContextValue>(
    () => ({
      session,
      isChecking,
      isConfigured,
      refreshSession,
      setAuthenticatedUser,
      signOut,
    }),
    [
      session,
      isChecking,
      isConfigured,
      refreshSession,
      setAuthenticatedUser,
      signOut,
    ],
  );

  return (
    <AuthSessionContext.Provider value={value}>
      {children}
    </AuthSessionContext.Provider>
  );
}

export function useAuthSession(): AuthSessionContextValue {
  const ctx = React.useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error("useAuthSession must be used within an AuthSessionProvider");
  }
  return ctx;
}
