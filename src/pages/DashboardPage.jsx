import { useCallback, useEffect, useState } from "react";
import { NoteEditor } from "../components/NoteEditor.jsx";
import { SidebarNoteList } from "../components/SidebarNoteList.jsx";
import { useLocale } from "../context/LocaleContext.jsx";

export function DashboardPage() {
  const { t } = useLocale();
  const [isMobileEditorOpen, setIsMobileEditorOpen] = useState(false);

  useEffect(() => {
    document.title = `${t("appName")} — Notes`;
  }, [t]);

  useEffect(() => {
    function handlePopState() {
      setIsMobileEditorOpen(false);
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const openMobileEditor = useCallback(() => {
    setIsMobileEditorOpen(true);
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      if (!window.history.state?.mobileEditor) {
        window.history.pushState({ mobileEditor: true }, "");
      }
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, []);

  const closeMobileEditor = useCallback(() => {
    setIsMobileEditorOpen(false);
    if (typeof window !== "undefined" && window.history.state?.mobileEditor) {
      window.history.back();
    }
  }, []);

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <SidebarNoteList
        visibilityClass={isMobileEditorOpen ? "hidden md:flex" : "flex"}
        onOpenNote={openMobileEditor}
      />
      <main
        id="main-content"
        tabIndex={-1}
        className={`${isMobileEditorOpen ? "flex" : "hidden md:flex"} min-h-dvh flex-1 flex-col overflow-y-auto md:h-dvh`}
      >
        <NoteEditor
          onMobileBack={closeMobileEditor}
          onNoteDeleted={closeMobileEditor}
        />
      </main>
    </div>
  );
}
