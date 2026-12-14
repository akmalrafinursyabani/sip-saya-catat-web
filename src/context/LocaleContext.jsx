import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { en } from "../i18n/en.js";
import { id } from "../i18n/id.js";

const STORAGE_KEY = "ssc_locale";
const DICTIONARIES = { en, id };

const LocaleContext = createContext(null);

function readInitialLocale() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "id") return saved;
  } catch {
    // Ignore storage read errors
  }
  return "en";
}

export function LocaleProvider({ children }) {
  const [locale, setLocaleState] = useState(readInitialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((nextLocale) => {
    if (nextLocale !== "en" && nextLocale !== "id") return;
    setLocaleState(nextLocale);
    try {
      localStorage.setItem(STORAGE_KEY, nextLocale);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const t = useCallback(
    (key, vars = {}) => {
      const dict = DICTIONARIES[locale] ?? en;
      let template = dict[key] ?? en[key] ?? key;
      for (const [varName, value] of Object.entries(vars)) {
        template = template.replaceAll(`{${varName}}`, String(value));
      }
      return template;
    },
    [locale],
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocale must be used inside LocaleProvider");
  return ctx;
}
