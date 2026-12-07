import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAuthServiceConfig, isLocalDemoAuthEnabled } from "../../../lib/env.ts";
import { createAuthService } from "../auth-service.ts";
import {
  resolveSafeRedirectPath,
  validateSignInCredentials,
} from "../auth-validation.ts";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function setEnvironmentVariable(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

describe("Authentication Validation & Backend Adapter (Task 5, mocked HTTP)", () => {
  it("1. rejects empty form submission with field-level errors", () => {
    const result = validateSignInCredentials({ identifier: "   ", password: "" });
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.ok(result.errors.identifier);
      assert.ok(result.errors.password);
    }
  });

  it("2. rejects invalid email format when email-only mode is configured", () => {
    const result = validateSignInCredentials(
      { identifier: "qa-lead", password: "secret" },
      "email",
    );
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.match(result.errors.identifier ?? "", /valid email/i);
    }
  });

  it("3. accepts valid usernames and emails and trims identifier whitespace", () => {
    const usernameRes = validateSignInCredentials(
      { identifier: "  qa.lead_01  ", password: "secret" },
      "email-or-username",
    );
    assert.equal(usernameRes.valid, true);
    if (usernameRes.valid) {
      assert.equal(usernameRes.trimmedIdentifier, "qa.lead_01");
    }

    const emailRes = validateSignInCredentials(
      { identifier: " qa@example.com ", password: "secret" },
      "email-or-username",
    );
    assert.equal(emailRes.valid, true);
    if (emailRes.valid) {
      assert.equal(emailRes.trimmedIdentifier, "qa@example.com");
    }
  });

  it("4. returns NOT_CONFIGURED and never grants access when backend URL is missing", async () => {
    const service = createAuthService({ baseUrl: "" });
    assert.equal(service.isConfigured(), false);

    const signInResult = await service.signIn({
      identifier: "qa@example.com",
      password: "any-password",
    });
    assert.equal(signInResult.ok, false);
    if (!signInResult.ok) {
      assert.equal(signInResult.code, "NOT_CONFIGURED");
    }

    const sessionState = await service.getSession();
    assert.equal(sessionState.status, "unconfigured");
  });

  it("uses local demo mode by default in development and disables it in production", () => {
    const originalNodeEnv = process.env.NODE_ENV;
    const originalAuthMode = process.env.NEXT_PUBLIC_AUTH_MODE;
    const originalApiBaseUrl = process.env.NEXT_PUBLIC_AUTH_API_BASE_URL;

    try {
      setEnvironmentVariable("NODE_ENV", "development");
      setEnvironmentVariable("NEXT_PUBLIC_AUTH_MODE", undefined);
      setEnvironmentVariable("NEXT_PUBLIC_AUTH_API_BASE_URL", "");
      assert.equal(isLocalDemoAuthEnabled(), true);
      assert.equal(getAuthServiceConfig().isLocalDemoMode, true);

      setEnvironmentVariable("NODE_ENV", "production");
      assert.equal(isLocalDemoAuthEnabled(), false);
      assert.equal(getAuthServiceConfig().isLocalDemoMode, false);
    } finally {
      setEnvironmentVariable("NODE_ENV", originalNodeEnv);
      setEnvironmentVariable("NEXT_PUBLIC_AUTH_MODE", originalAuthMode);
      setEnvironmentVariable("NEXT_PUBLIC_AUTH_API_BASE_URL", originalApiBaseUrl);
    }
  });

  it("authenticates local demo accounts without making an API request", async () => {
    const storage = new Map<string, string>();
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        sessionStorage: {
          getItem: (key: string) => storage.get(key) ?? null,
          setItem: (key: string, value: string) => storage.set(key, value),
          removeItem: (key: string) => storage.delete(key),
        },
      },
    });

    try {
      const service = createAuthService({ localDemoMode: true });
      assert.equal(service.isConfigured(), true);

      const admin = await service.signIn({
        identifier: "admin@example.com",
        password: "AdminDemo123!",
      });
      assert.equal(admin.ok, true);
      if (admin.ok) {
        assert.equal(admin.user.role, "admin");
        assert.equal(admin.redirectTo, "/admin");
      }

      const session = await service.getSession();
      assert.equal(session.status, "authenticated");
      if (session.status === "authenticated") {
        assert.equal(session.user.identifier, "admin@example.com");
      }

      const invalid = await service.signIn({
        identifier: "user@example.com",
        password: "wrong",
      });
      assert.equal(invalid.ok, false);

      const signedOut = await service.signOut();
      assert.equal(signedOut.ok, true);
      assert.equal((await service.getSession()).status, "unauthenticated");

      const user = await service.signIn({
        identifier: "user@example.com",
        password: "UserDemo123!",
      });
      assert.equal(user.ok, true);
      if (user.ok) {
        assert.equal(user.user.role, "user");
        assert.equal(user.redirectTo, "/dashboard");
      }
    } finally {
      if (previousWindow) {
        Object.defineProperty(globalThis, "window", previousWindow);
      } else {
        Reflect.deleteProperty(globalThis, "window");
      }
    }
  });

  it("5. handles network failures safely without exposing raw errors", async () => {
    const service = createAuthService({
      baseUrl: "https://auth.example.test",
      fetchFn: async () => {
        throw new TypeError("Failed to fetch");
      },
    });

    const result = await service.signIn({
      identifier: "qa@example.com",
      password: "password123",
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.code, "NETWORK_ERROR");
      assert.doesNotMatch(result.message, /TypeError/i);
    }
  });

  it("6. handles 503 service unavailable responses", async () => {
    const service = createAuthService({
      baseUrl: "https://auth.example.test",
      fetchFn: async () => jsonResponse(503, { error: "upstream down" }),
    });

    const result = await service.signIn({
      identifier: "qa@example.com",
      password: "password123",
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.code, "SERVICE_UNAVAILABLE");
    }
  });

  it("7. handles invalid credentials and expired-session responses", async () => {
    const invalidService = createAuthService({
      baseUrl: "https://auth.example.test",
      fetchFn: async () => jsonResponse(401, { message: "bad password" }),
    });
    const invalidRes = await invalidService.signIn({
      identifier: "qa@example.com",
      password: "wrong",
    });
    assert.equal(invalidRes.ok, false);
    if (!invalidRes.ok) {
      assert.equal(invalidRes.code, "INVALID_CREDENTIALS");
    }

    const expiredService = createAuthService({
      baseUrl: "https://auth.example.test",
      fetchFn: async () => jsonResponse(401, { code: "SESSION_EXPIRED" }),
    });
    const session = await expiredService.getSession();
    assert.equal(session.status, "unauthenticated");
    if (session.status === "unauthenticated") {
      assert.equal(session.reason, "session-expired");
    }
  });

  it("8. authenticates only on valid backend user payload and sends credentials: include", async () => {
    let capturedInit: RequestInit | undefined;
    let capturedUrl = "";

    const service = createAuthService({
      baseUrl: "https://auth.example.test/",
      fetchFn: async (input, init) => {
        capturedUrl = String(input);
        capturedInit = init;
        return jsonResponse(200, {
          user: {
            id: "u-101",
            identifier: "qa@example.com",
            displayName: "QA Lead",
          },
          redirectTo: "/upload",
        });
      },
    });

    const result = await service.signIn({
      identifier: "  qa@example.com ",
      password: "secret-value",
    });

    assert.equal(capturedUrl, "https://auth.example.test/auth/login");
    assert.equal(capturedInit?.credentials, "include");
    assert.equal(capturedInit?.method, "POST");
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.user.id, "u-101");
      assert.equal(result.redirectTo, "/upload");
    }

    // Reject empty 200 payload that lacks user object
    const malformedService = createAuthService({
      baseUrl: "https://auth.example.test",
      fetchFn: async () => jsonResponse(200, { ok: true }),
    });
    const malformedRes = await malformedService.signIn({
      identifier: "qa@example.com",
      password: "secret",
    });
    assert.equal(malformedRes.ok, false);
    if (!malformedRes.ok) {
      assert.equal(malformedRes.code, "UNEXPECTED_ERROR");
    }
  });

  it("9. prevents open redirects and login loops in resolveSafeRedirectPath", () => {
    assert.equal(resolveSafeRedirectPath("/upload"), "/upload");
    assert.equal(resolveSafeRedirectPath("/history/RUN-1"), "/history/RUN-1");
    assert.equal(resolveSafeRedirectPath("https://evil.example"), "/dashboard");
    assert.equal(resolveSafeRedirectPath("//evil.example"), "/dashboard");
    assert.equal(resolveSafeRedirectPath("/\\evil.example"), "/dashboard");
    assert.equal(resolveSafeRedirectPath("/login?next=/x"), "/dashboard");
    assert.equal(resolveSafeRedirectPath(undefined), "/dashboard");
  });

  it("10. supports getSession and signOut against backend contract", async () => {
    const service = createAuthService({
      baseUrl: "https://auth.example.test",
      fetchFn: async (input) => {
        const url = String(input);
        if (url.endsWith("/auth/session")) {
          return jsonResponse(200, {
            authenticated: true,
            user: { id: "u-1", identifier: "qa.user" },
          });
        }
        return new Response(null, { status: 204 });
      },
    });

    const session = await service.getSession();
    assert.equal(session.status, "authenticated");
    if (session.status === "authenticated") {
      assert.equal(session.user.identifier, "qa.user");
    }

    const out = await service.signOut();
    assert.equal(out.ok, true);
  });
});
