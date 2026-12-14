import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { LocaleProvider, useLocale } from "./context/LocaleContext.jsx";
import { NotesProvider } from "./context/NotesContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { AuthPage } from "./pages/AuthPage.jsx";
import { DashboardPage } from "./pages/DashboardPage.jsx";

function AppShell() {
  const { isAuthenticated, isRestoring, toastMessage } = useAuth();
  const { t } = useLocale();

  return (
    <>
      <a href="#main-content" className="skip-link visually-hidden">
        {t("skipToContent")}
      </a>

      {isRestoring ? (
        <main id="main-content" className="flex min-h-dvh items-center justify-center p-6">
          <p role="progressbar" className="text-sm font-medium" style={{ color: "var(--text-muted)" }}>
            {t("restoringSession")}
          </p>
        </main>
      ) : isAuthenticated ? (
        <NotesProvider>
          <DashboardPage />
        </NotesProvider>
      ) : (
        <AuthPage />
      )}

      {/* Centralized polite live region for login / logout / note status toasts */}
      <div aria-live="polite" aria-atomic="true" className="pointer-events-none fixed right-4 bottom-4 z-40">
        {toastMessage && (
          <div
            role="status"
            className="rounded-2xl border px-4 py-3 text-sm font-semibold shadow-lg"
            style={{
              backgroundColor: "var(--brand-container)",
              color: "var(--brand-on-container)",
              borderColor: "var(--brand-primary)",
            }}
          >
            {toastMessage}
          </div>
        )}
      </div>
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}
