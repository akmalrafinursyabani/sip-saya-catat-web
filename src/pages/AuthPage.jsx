import { useEffect, useId, useRef, useState } from "react";
import { FriendlyBanner } from "../components/FriendlyBanner.jsx";
import { PreferencesBar } from "../components/PreferencesBar.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useLocale } from "../context/LocaleContext.jsx";
import { getErrorCopy } from "../utils/errorCopy.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthPage() {
  const { login, register, sessionError, clearSessionError } = useAuth();
  const { t } = useLocale();

  const [mode, setMode] = useState("sign_in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [apiError, setApiError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const headingId = useId();
  const emailId = useId();
  const emailErrId = useId();
  const passwordId = useId();
  const passwordHintId = useId();
  const passwordErrId = useId();
  const visibilityWarnId = useId();

  useEffect(() => {
    document.title = `${mode === "sign_in" ? t("authTitleSignIn") : t("authTitleRegister")} | ${t("appName")}`;
  }, [mode, t]);

  const activeError = apiError ?? sessionError;
  const errorCopy = getErrorCopy(activeError, t);

  function switchMode(nextMode) {
    setMode(nextMode);
    setEmailError("");
    setPasswordError("");
    setApiError(null);
    clearSessionError();
  }

  function validateFields() {
    const trimmed = email.trim();
    const nextEmailError = EMAIL_PATTERN.test(trimmed) ? "" : t("validationEmail");
    let nextPasswordError = "";
    if (mode === "register" && password.length < 8) {
      nextPasswordError = t("validationPasswordMin");
    } else if (mode === "sign_in" && password.length === 0) {
      nextPasswordError = t("validationPasswordRequired");
    }

    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);

    if (nextEmailError) {
      emailRef.current?.focus();
      return false;
    }
    if (nextPasswordError) {
      passwordRef.current?.focus();
      return false;
    }
    return true;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;
    if (!validateFields()) return;

    setIsSubmitting(true);
    setApiError(null);
    clearSessionError();

    try {
      if (mode === "register") {
        await register({ email, password });
      } else {
        await login({ email, password });
      }
    } catch (err) {
      setApiError(err);
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleErrorAction() {
    if (errorCopy?.actionType === "SIGN_IN") {
      switchMode("sign_in");
    } else if (errorCopy?.actionType === "RETRY") {
      setApiError(null);
      clearSessionError();
    }
  }

  return (
    <main
      id="main-content"
      className="flex min-h-dvh flex-col items-center justify-center px-4 py-10"
      style={{ backgroundColor: "var(--bg-canvas)" }}
    >
      <div className="w-full max-w-md space-y-6">
        <PreferencesBar />

        <section
          className="rounded-3xl border p-6 shadow-sm sm:p-8"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <p className="text-xs font-bold tracking-wider uppercase" style={{ color: "var(--brand-primary)" }}>
            {t("appName")}
          </p>
          <h1 id={headingId} className="mt-1 text-2xl font-bold tracking-tight">
            {mode === "sign_in" ? t("authTitleSignIn") : t("authTitleRegister")}
          </h1>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
            {t("authSubtitle")}
          </p>

          <div className="mt-5 flex gap-2" role="group" aria-label={t("authTitleSignIn")}>
            {[
              { id: "sign_in", label: t("authTabSignIn") },
              { id: "register", label: t("authTabRegister") },
            ].map((tab) => {
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={isSubmitting}
                  aria-pressed={active}
                  onClick={() => switchMode(tab.id)}
                  className="min-h-[44px] flex-1 rounded-xl border px-3 text-sm font-semibold transition-colors"
                  style={{
                    backgroundColor: active ? "var(--brand-container)" : "var(--bg-canvas)",
                    color: active ? "var(--brand-on-container)" : "var(--text-muted)",
                    borderColor: active ? "var(--brand-primary)" : "var(--border-subtle)",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {errorCopy && (
            <div className="mt-5">
              <FriendlyBanner
                title={errorCopy.title}
                message={errorCopy.message}
                actionLabel={errorCopy.actionLabel}
                onAction={errorCopy.actionLabel ? handleErrorAction : undefined}
                isError
              />
            </div>
          )}

          <form
            aria-labelledby={headingId}
            method="POST"
            noValidate
            onSubmit={handleSubmit}
            className="mt-5 space-y-4"
          >
            <div>
              <label htmlFor={emailId} className="mb-1.5 block text-sm font-semibold">
                {t("emailLabel")}
              </label>
              <input
                ref={emailRef}
                id={emailId}
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                disabled={isSubmitting}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (emailError) setEmailError("");
                  if (apiError) setApiError(null);
                }}
                onBlur={() => {
                  if (email.trim() && !EMAIL_PATTERN.test(email.trim())) {
                    setEmailError(t("validationEmail"));
                  }
                }}
                placeholder={t("emailPlaceholder")}
                aria-invalid={emailError ? "true" : undefined}
                aria-describedby={emailError ? emailErrId : undefined}
                className="min-h-[48px] w-full rounded-xl border px-3.5 py-2.5"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: emailError ? "var(--error-border)" : "var(--border-input)",
                  color: "var(--text-primary)",
                }}
              />
              {emailError && (
                <p id={emailErrId} className="mt-1.5 text-sm" style={{ color: "var(--error-text)" }}>
                  {emailError}
                </p>
              )}
            </div>

            <div>
              <label htmlFor={passwordId} className="mb-1.5 block text-sm font-semibold">
                {t("passwordLabel")}
              </label>
              {mode === "register" && (
                <p id={passwordHintId} className="mb-1.5 text-xs" style={{ color: "var(--text-muted)" }}>
                  {t("passwordHintRegister")}
                </p>
              )}
              <div className="relative">
                <input
                  ref={passwordRef}
                  id={passwordId}
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={mode === "register" ? 8 : 1}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  enterKeyHint="done"
                  disabled={isSubmitting}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (passwordError) setPasswordError("");
                    if (apiError) setApiError(null);
                  }}
                  aria-invalid={passwordError ? "true" : undefined}
                  aria-describedby={
                    [mode === "register" ? passwordHintId : null, passwordError ? passwordErrId : null]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
                  className="min-h-[48px] w-full rounded-xl border px-3.5 py-2.5 pr-12"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: passwordError ? "var(--error-border)" : "var(--border-input)",
                    color: "var(--text-primary)",
                  }}
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                  aria-describedby={visibilityWarnId}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-0 right-0 flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl"
                  style={{ color: "var(--text-muted)" }}
                >
                  {showPassword ? (
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                      <path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46A11.8 11.8 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78 3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z" />
                    </svg>
                  ) : (
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                      <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" />
                    </svg>
                  )}
                </button>
                <span id={visibilityWarnId} className="visually-hidden">
                  {t("passwordVisibilityWarning")}
                </span>
              </div>
              {passwordError && (
                <p id={passwordErrId} className="mt-1.5 text-sm" style={{ color: "var(--error-text)" }}>
                  {passwordError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[48px] w-full rounded-xl px-4 py-3 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{
                backgroundColor: "var(--brand-primary)",
                color: "var(--brand-on-primary)",
              }}
            >
              {isSubmitting
                ? mode === "sign_in"
                  ? t("loadingSignIn")
                  : t("loadingRegister")
                : mode === "sign_in"
                  ? t("submitSignIn")
                  : t("submitRegister")}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
