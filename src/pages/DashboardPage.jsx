import { useEffect } from "react";
import { NoteReadPreview } from "../components/NoteReadPreview.jsx";
import { SidebarNoteList } from "../components/SidebarNoteList.jsx";
import { useLocale } from "../context/LocaleContext.jsx";

export function DashboardPage() {
  const { t } = useLocale();

  useEffect(() => {
    document.title = `${t("appName")} — Notes`;
  }, [t]);

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <SidebarNoteList />
      <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto">
        <NoteReadPreview />
      </main>
    </div>
  );
}
