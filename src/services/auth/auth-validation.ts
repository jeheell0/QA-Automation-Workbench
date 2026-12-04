import type { AuthIdentifierMode } from "../../types/auth.ts";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{2,128}$/;

export interface SignInFormErrors {
  identifier?: string;
  password?: string;
}

export type SignInValidationResult =
  | {
      valid: true;
      trimmedIdentifier: string;
    }
  | {
      valid: false;
      errors: SignInFormErrors;
    };

/**
 * Validates login form fields without logging or mutating the password.
 */
export function validateSignInCredentials(
  input: { identifier: string; password: string },
  identifierMode: AuthIdentifierMode = "email-or-username",
): SignInValidationResult {
  const trimmedIdentifier = input.identifier.trim();
  const errors: SignInFormErrors = {};

  if (!trimmedIdentifier) {
    errors.identifier =
      identifierMode === "email"
        ? "Enter your email address."
        : "Enter your email address or username.";
  } else if (identifierMode === "email") {
    if (!EMAIL_PATTERN.test(trimmedIdentifier)) {
      errors.identifier = "Enter a valid email address (for example, name@company.com).";
    }
  } else if (trimmedIdentifier.includes("@")) {
    if (!EMAIL_PATTERN.test(trimmedIdentifier)) {
      errors.identifier = "Enter a valid email address or a valid username.";
    }
  } else if (!USERNAME_PATTERN.test(trimmedIdentifier)) {
    errors.identifier =
      "Username must be at least 2 characters and contain only letters, numbers, '.', '_', or '-'.";
  }

  if (input.password.length === 0) {
    errors.password = "Enter your password.";
  }

  if (errors.identifier || errors.password) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    trimmedIdentifier,
  };
}

/**
 * Restricts post-login redirects to safe internal application routes,
 * blocking external URLs, protocol-relative URLs, and login redirect loops.
 */
export function resolveSafeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!candidate) {
    return fallback;
  }
  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    trimmed.toLowerCase().startsWith("/login")
  ) {
    return fallback;
  }
  return trimmed;
}
