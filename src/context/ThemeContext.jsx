import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "color-scheme";
const ThemeContext = createContext(null);

function readStoredScheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage errors
  }
  return "system";
}

function applySchemeToMeta(scheme) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.content = scheme === "system" ? "light dark" : scheme;
  }
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readStoredScheme);

  useEffect(() => {
    applySchemeToMeta(theme);
  }, [theme]);

  // Sync color-scheme preference across browser tabs
  useEffect(() => {
    function handleStorage(event) {
      if (event.key === STORAGE_KEY) {
        const next = event.newValue === "light" || event.newValue === "dark" ? event.newValue : "system";
        setThemeState(next);
      }
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const setTheme = useCallback((nextTheme) => {
    if (nextTheme !== "system" && nextTheme !== "light" && nextTheme !== "dark") return;
    setThemeState(nextTheme);
    applySchemeToMeta(nextTheme);
    try {
      if (nextTheme === "system") {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, nextTheme);
      }
    } catch {
      // Theme still applies visually even if storage is blocked
    }
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
