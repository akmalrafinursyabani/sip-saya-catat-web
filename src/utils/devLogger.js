const SENSITIVE_KEYS = new Set(["password", "token", "authorization", "jwt", "secret"]);

function isDevLoggingEnabled() {
  return (
    typeof import.meta !== "undefined" &&
    Boolean(import.meta.env?.DEV) &&
    import.meta.env?.MODE !== "test"
  );
}

export function redactSensitiveMeta(meta) {
  if (!meta || typeof meta !== "object") return meta;
  const clean = {};
  for (const [key, value] of Object.entries(meta)) {
    clean[key] = SENSITIVE_KEYS.has(key.toLowerCase()) ? "[REDACTED]" : value;
  }
  return clean;
}

export const devLog = {
  info(scope, message, meta) {
    if (!isDevLoggingEnabled()) return;
    if (meta !== undefined) {
      console.info(`[SipSayaCatat][${scope}] ${message}`, redactSensitiveMeta(meta));
    } else {
      console.info(`[SipSayaCatat][${scope}] ${message}`);
    }
  },
  warn(scope, message, meta) {
    if (!isDevLoggingEnabled()) return;
    if (meta !== undefined) {
      console.warn(`[SipSayaCatat][${scope}] ${message}`, redactSensitiveMeta(meta));
    } else {
      console.warn(`[SipSayaCatat][${scope}] ${message}`);
    }
  },
  error(scope, message, meta) {
    if (!isDevLoggingEnabled()) return;
    if (meta !== undefined) {
      console.error(`[SipSayaCatat][${scope}] ${message}`, redactSensitiveMeta(meta));
    } else {
      console.error(`[SipSayaCatat][${scope}] ${message}`);
    }
  },
};
