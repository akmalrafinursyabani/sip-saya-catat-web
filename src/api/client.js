const DEFAULT_API_BASE_URL = "http://localhost:1411/api/v1";
const REQUEST_TIMEOUT_MS = 15_000;
const TOKEN_STORAGE_KEY = "ssc_auth_token";

export function getApiBaseUrl() {
  const configured =
    typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL
      ? import.meta.env.VITE_API_BASE_URL
      : DEFAULT_API_BASE_URL;
  return configured.replace(/\/+$/, "");
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors gracefully
  }
}

export class ApiClientError extends Error {
  constructor({ kind, action = null, httpCode = null, fieldErrors = {}, serverMessage = null }) {
    super(serverMessage || kind);
    this.name = "ApiClientError";
    this.kind = kind;
    this.action = action;
    this.httpCode = httpCode;
    this.fieldErrors = fieldErrors;
    this.serverMessage = serverMessage;
  }
}

export function mapHttpError(status, payload, context = "general") {
  const errObj = payload?.error ?? null;
  const code = errObj?.code ?? null;
  const serverAction = errObj?.action?.type ?? null;
  const fieldErrors = {};
  for (const detail of errObj?.details ?? []) {
    if (detail?.path && detail?.message) {
      fieldErrors[detail.path] = detail.message;
    }
  }

  let kind = "SERVER_ERROR";
  if (status === 400 || code === "VALIDATION_ERROR") {
    kind = "VALIDATION";
  } else if (status === 401 && context === "login") {
    kind = "INVALID_CREDENTIALS";
  } else if (status === 401 || code === "UNAUTHORIZED") {
    kind = "SESSION_EXPIRED";
  } else if (status === 404 || code === "NOT_FOUND") {
    kind = "NOT_FOUND";
  } else if (status === 409 && context === "register") {
    kind = "EMAIL_ALREADY_EXISTS";
  } else if (status >= 500) {
    kind = "SERVER_ERROR";
  }

  let action = serverAction;
  if (kind === "INVALID_CREDENTIALS") {
    action = null;
  } else if (!action) {
    if (kind === "SESSION_EXPIRED" || kind === "EMAIL_ALREADY_EXISTS") action = "SIGN_IN";
    else if (kind === "NOT_FOUND") action = "SYNC_ACCOUNT";
    else if (kind === "SERVER_ERROR") action = "RETRY";
  }

  return new ApiClientError({
    kind,
    action,
    httpCode: status,
    fieldErrors,
    serverMessage: errObj?.message ?? null,
  });
}

export async function apiRequest(path, { method = "GET", body, token, context = "general" } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const authToken = token !== undefined ? token : getStoredToken();
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsed = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      throw mapHttpError(response.status, parsed, context);
    }

    return parsed;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    if (err?.name === "AbortError") {
      throw new ApiClientError({ kind: "TIMEOUT", action: "RETRY" });
    }
    const isOffline = typeof window !== "undefined" && window.navigator?.onLine === false;
    throw new ApiClientError({
      kind: isOffline ? "OFFLINE" : "TIMEOUT",
      action: "RETRY",
    });
  } finally {
    clearTimeout(timeoutId);
  }
}
