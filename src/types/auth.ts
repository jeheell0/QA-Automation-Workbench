export type AuthIdentifierMode = "email" | "email-or-username";

export type AuthErrorCode =
  | "NOT_CONFIGURED"
  | "INVALID_CREDENTIALS"
  | "SESSION_EXPIRED"
  | "NETWORK_ERROR"
  | "SERVICE_UNAVAILABLE"
  | "VALIDATION_ERROR"
  | "UNEXPECTED_ERROR";

export interface AuthUser {
  id: string;
  identifier: string;
  displayName?: string;
  email?: string;
  role?: string;
}

export type AuthSessionState =
  | {
      status: "unconfigured";
      user: null;
      message: string;
    }
  | {
      status: "authenticated";
      user: AuthUser;
    }
  | {
      status: "unauthenticated";
      user: null;
      reason: "none" | "signed-out" | "session-expired";
    };

export interface SignInCredentials {
  identifier: string;
  password: string;
}

export type SignInResult =
  | {
      ok: true;
      user: AuthUser;
      redirectTo: string;
    }
  | {
      ok: false;
      code: AuthErrorCode;
      message: string;
    };

export type SignOutResult =
  | {
      ok: true;
    }
  | {
      ok: false;
      code: AuthErrorCode;
      message: string;
    };

export interface AuthService {
  isConfigured(): boolean;
  getIdentifierMode(): AuthIdentifierMode;
  signIn(
    credentials: SignInCredentials,
    options?: { nextPath?: string | null },
  ): Promise<SignInResult>;
  getSession(): Promise<AuthSessionState>;
  signOut(): Promise<SignOutResult>;
}
