import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { fetchCurrentUser, loginAccount, registerAccount } from "../api/auth.api.js";
import { getStoredToken, saveStoredToken } from "../api/client.js";
import { useLocale } from "./LocaleContext.jsx";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { t } = useLocale();
  const [user, setUser] = useState(null);
  const [isRestoring, setIsRestoring] = useState(() => Boolean(getStoredToken()));
  const [toastMessage, setToastMessage] = useState("");
  const [sessionError, setSessionError] = useState(null);

  const showToast = useCallback((message) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(""), 4_000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setIsRestoring(false);
      return;
    }

    let cancelled = false;
    fetchCurrentUser()
      .then((data) => {
        if (!cancelled) {
          setUser(data.user);
          setSessionError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          if (err.kind === "SESSION_EXPIRED") {
            saveStoredToken(null);
            setUser(null);
            setSessionError(err);
          } else {
            setSessionError(err);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setIsRestoring(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async ({ email, password }) => {
      const data = await loginAccount({ email: email.trim().toLowerCase(), password });
      saveStoredToken(data.token);
      setUser(data.user);
      setSessionError(null);
      showToast(t("signedInToast", { email: data.user.email }));
      return data.user;
    },
    [showToast, t],
  );

  const register = useCallback(
    async ({ email, password }) => {
      const data = await registerAccount({ email: email.trim().toLowerCase(), password });
      saveStoredToken(data.token);
      setUser(data.user);
      setSessionError(null);
      showToast(t("signedInToast", { email: data.user.email }));
      return data.user;
    },
    [showToast, t],
  );

  const signOut = useCallback(
    (reasonError = null) => {
      saveStoredToken(null);
      setUser(null);
      setSessionError(reasonError);
      if (!reasonError) {
        showToast(t("signedOutToast"));
      }
    },
    [showToast, t],
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isRestoring,
      sessionError,
      clearSessionError: () => setSessionError(null),
      toastMessage,
      showToast,
      login,
      register,
      signOut,
    }),
    [user, isRestoring, sessionError, toastMessage, showToast, login, register, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
