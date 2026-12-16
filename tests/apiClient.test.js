import { describe, expect, it } from "vitest";
import { ApiClientError, mapHttpError } from "../src/api/client.js";
import { en } from "../src/i18n/en.js";
import { id as idDict } from "../src/i18n/id.js";
import { redactSensitiveMeta } from "../src/utils/devLogger.js";
import { getErrorCopy } from "../src/utils/errorCopy.js";

const makeT = (dict) => (key) => dict[key] ?? key;

describe("mapHttpError", () => {
  it("maps 401 during login to INVALID_CREDENTIALS with no recovery action", () => {
    const err = mapHttpError(
      401,
      { error: { code: "UNAUTHORIZED", message: "Invalid credentials" } },
      "login"
    );
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err.kind).toBe("INVALID_CREDENTIALS");
    expect(err.action).toBeNull();
  });

  it("maps 401 on protected routes to SESSION_EXPIRED with SIGN_IN action", () => {
    const err = mapHttpError(401, { error: { code: "UNAUTHORIZED" } }, "general");
    expect(err.kind).toBe("SESSION_EXPIRED");
    expect(err.action).toBe("SIGN_IN");
  });

  it("maps 400 validation errors and extracts field-level details", () => {
    const err = mapHttpError(400, {
      error: {
        code: "VALIDATION_ERROR",
        details: [{ path: "email", message: "Must be a valid email" }],
      },
    });
    expect(err.kind).toBe("VALIDATION");
    expect(err.fieldErrors).toEqual({ email: "Must be a valid email" });
  });

  it("maps 404 to NOT_FOUND with SYNC_ACCOUNT and 409 register to EMAIL_ALREADY_EXISTS", () => {
    const notFound = mapHttpError(404, { error: { code: "NOT_FOUND" } });
    expect(notFound.kind).toBe("NOT_FOUND");
    expect(notFound.action).toBe("SYNC_ACCOUNT");

    const conflict = mapHttpError(409, { error: { code: "CONFLICT" } }, "register");
    expect(conflict.kind).toBe("EMAIL_ALREADY_EXISTS");
    expect(conflict.action).toBe("SIGN_IN");
  });

  it("maps 5xx server failures to SERVER_ERROR with RETRY action", () => {
    const err = mapHttpError(503, null);
    expect(err.kind).toBe("SERVER_ERROR");
    expect(err.action).toBe("RETRY");
  });
});

describe("getErrorCopy", () => {
  it("returns concise wrong-credential copy without a retry action in EN and ID", () => {
    const err = mapHttpError(401, null, "login");

    const enCopy = getErrorCopy(err, makeT(en));
    expect(enCopy.title).toBeNull();
    expect(enCopy.message).toBe("Incorrect email or password. Please try again.");
    expect(enCopy.actionLabel).toBeNull();

    const idCopy = getErrorCopy(err, makeT(idDict));
    expect(idCopy.title).toBeNull();
    expect(idCopy.message).toBe("Email atau password salah. Silahkan coba lagi.");
    expect(idCopy.actionLabel).toBeNull();
  });

  it("keeps all localized error messages free of technical jargon", () => {
    const forbidden = /\b(HTTP|API|JWT|JSON|token|500|401|404)\b/i;
    const kinds = [
      "OFFLINE",
      "TIMEOUT",
      "INVALID_CREDENTIALS",
      "EMAIL_ALREADY_EXISTS",
      "NOT_FOUND",
      "SESSION_EXPIRED",
      "VALIDATION",
      "SERVER_ERROR",
    ];

    for (const dict of [en, idDict]) {
      const t = makeT(dict);
      for (const kind of kinds) {
        const copy = getErrorCopy(new ApiClientError({ kind }), t);
        expect(`${copy.title ?? ""} ${copy.message}`).not.toMatch(forbidden);
      }
    }
  });
});

describe("redactSensitiveMeta", () => {
  it("redacts passwords, tokens, and authorization headers while keeping safe debug info", () => {
    const clean = redactSensitiveMeta({
      apiBaseUrl: "http://localhost:1411/api/v1",
      password: "secretPassword123",
      Authorization: "Bearer super-secret-jwt",
      token: "abc",
      kind: "TIMEOUT",
    });

    expect(clean).toEqual({
      apiBaseUrl: "http://localhost:1411/api/v1",
      password: "[REDACTED]",
      Authorization: "[REDACTED]",
      token: "[REDACTED]",
      kind: "TIMEOUT",
    });
  });
});
