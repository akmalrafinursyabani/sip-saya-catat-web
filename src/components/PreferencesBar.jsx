import { useLocale } from "../context/LocaleContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";

export function PreferencesBar({ compact = false }) {
  const { locale, setLocale, t } = useLocale();
  const { theme, setTheme } = useTheme();

  const themeOptions = [
    { value: "system", label: t("themeSystem") },
    { value: "light", label: t("themeLight") },
    { value: "dark", label: t("themeDark") },
  ];

  return (
    <div className={compact ? "flex flex-col gap-3" : "flex flex-wrap items-center justify-between gap-3"}>
      <div className="flex items-center gap-1.5" role="group" aria-label={t("languageLabel")}>
        {[
          { code: "en", label: "EN" },
          { code: "id", label: "ID" },
        ].map((item) => {
          const active = locale === item.code;
          return (
            <button
              key={item.code}
              type="button"
              aria-pressed={active}
              onClick={() => setLocale(item.code)}
              className="min-h-[44px] min-w-[44px] rounded-xl border px-3 text-sm font-semibold transition-colors"
              style={{
                backgroundColor: active ? "var(--brand-container)" : "var(--bg-surface)",
                color: active ? "var(--brand-on-container)" : "var(--text-muted)",
                borderColor: active ? "var(--brand-primary)" : "var(--border-subtle)",
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5" role="group" aria-label={t("themeLabel")}>
        {themeOptions.map((item) => {
          const active = theme === item.value;
          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={active}
              onClick={() => setTheme(item.value)}
              className="min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors"
              style={{
                backgroundColor: active ? "var(--brand-container)" : "var(--bg-surface)",
                color: active ? "var(--brand-on-container)" : "var(--text-muted)",
                borderColor: active ? "var(--brand-primary)" : "var(--border-subtle)",
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
