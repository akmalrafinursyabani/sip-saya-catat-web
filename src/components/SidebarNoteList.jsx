import { useId, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { useLocale } from "../context/LocaleContext.jsx";
import { useNotes } from "../context/NotesContext.jsx";
import { getErrorCopy } from "../utils/errorCopy.js";
import { formatNoteDate } from "../utils/formatDate.js";
import { extractNotePlainText } from "../utils/notePreview.js";
import { ConfirmDialog } from "./ConfirmDialog.jsx";
import { FriendlyBanner } from "./FriendlyBanner.jsx";
import { PreferencesBar } from "./PreferencesBar.jsx";

export function SidebarNoteList({ visibilityClass = "flex", onOpenNote }) {
  const { user, signOut } = useAuth();
  const { locale, t } = useLocale();
  const {
    visibleNotes,
    selectedNoteId,
    setSelectedNoteId,
    searchQuery,
    setSearchQuery,
    sortOrder,
    setSortOrder,
    isLoading,
    isMutating,
    error,
    refreshNotes,
    createNewNote,
    removeNote,
  } = useNotes();

  const [showSignOutDialog, setShowSignOutDialog] = useState(false);
  const [pendingDeleteNote, setPendingDeleteNote] = useState(null);
  const searchInputId = useId();
  const errorCopy = getErrorCopy(error, t);

  return (
    <aside
      aria-label={t("appName")}
      className={`${visibilityClass} min-h-dvh w-full flex-col border-b md:h-dvh md:w-80 md:shrink-0 md:border-r md:border-b-0 lg:w-96`}
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="border-b p-4" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold tracking-tight">{t("appName")}</h1>
            {user?.email && (
              <p className="mt-0.5 text-sm font-semibold" style={{ color: "var(--brand-primary)" }}>
                {t("welcomeUser", { email: user.email })}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => refreshNotes({ announce: true })}
            disabled={isLoading}
            aria-label={t("syncNotes")}
            className="ssc-btn-surface inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border disabled:opacity-50"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-canvas)",
              color: "var(--brand-primary)",
            }}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="currentColor"
              className={isLoading ? "animate-spin" : ""}
            >
              <path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z" />
            </svg>
          </button>
        </div>

        <button
          type="button"
          onClick={async () => {
            const created = await createNewNote();
            if (created) onOpenNote?.();
          }}
          disabled={isMutating}
          className="ssc-btn-primary mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
          style={{
            backgroundColor: "var(--brand-primary)",
            color: "var(--brand-on-primary)",
          }}
        >
          <span aria-hidden="true" className="text-lg leading-none">
            +
          </span>
          {t("newNote")}
        </button>

        <search className="mt-3">
          <label htmlFor={searchInputId} className="visually-hidden">
            {t("searchLabel")}
          </label>
          <div className="relative">
            <input
              id={searchInputId}
              type="search"
              name="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t("searchPlaceholder")}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="min-h-[44px] w-full rounded-xl border px-3.5 py-2 pr-11 text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-input)",
                color: "var(--text-primary)",
              }}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={t("clearSearch")}
                onClick={() => setSearchQuery("")}
                className="ssc-btn-icon absolute top-0 right-0 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-sm font-bold"
                style={{ color: "var(--text-muted)" }}
              >
                ×
              </button>
            )}
          </div>
        </search>

        <div className="mt-3 flex gap-2" role="group" aria-label={t("sortLabel")}>
          {[
            { value: "latest", label: t("sortLatest") },
            { value: "oldest", label: t("sortOldest") },
          ].map((option) => {
            const active = sortOrder === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setSortOrder(option.value)}
                className="ssc-btn-surface min-h-[44px] flex-1 rounded-xl border px-3 text-xs font-semibold"
                style={{
                  backgroundColor: active ? "var(--brand-container)" : "var(--bg-canvas)",
                  color: active ? "var(--brand-on-container)" : "var(--text-muted)",
                  borderColor: active ? "var(--brand-primary)" : "var(--border-subtle)",
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {errorCopy && (
          <div className="mb-3">
            <FriendlyBanner
              title={errorCopy.title}
              message={errorCopy.message}
              actionLabel={errorCopy.actionLabel}
              onAction={() => refreshNotes({ announce: true })}
              isError
            />
          </div>
        )}

        {isLoading && visibleNotes.length === 0 ? (
          <div className="flex items-center justify-center py-10 text-sm" style={{ color: "var(--text-muted)" }}>
            <span role="progressbar" aria-label={t("syncingNotes")}>
              {t("syncingNotes")}
            </span>
          </div>
        ) : visibleNotes.length === 0 ? (
          <div
            className="rounded-2xl border p-5 text-center"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <p className="font-semibold">
              {searchQuery ? t("emptySearchTitle") : t("emptyNotesTitle")}
            </p>
            <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
              {searchQuery ? t("emptySearchBody") : t("emptyNotesBody")}
            </p>
          </div>
        ) : (
          <ul role="list" className="space-y-2">
            {visibleNotes.map((note) => {
              const isSelected = note.id === selectedNoteId;
              const previewText = extractNotePlainText(note.blocks);
              const noteTitle = note.title?.trim() || t("untitledNote");
              return (
                <li key={note.id} className="ssc-note-item">
                  <div
                    className="ssc-card flex items-start gap-1 rounded-2xl border transition-colors"
                    style={{
                      backgroundColor: isSelected ? "var(--bg-subtle)" : "var(--bg-canvas)",
                      borderColor: isSelected ? "var(--brand-primary)" : "var(--border-subtle)",
                    }}
                  >
                    <button
                      type="button"
                      aria-current={isSelected ? "true" : undefined}
                      onClick={() => {
                        setSelectedNoteId(note.id);
                        onOpenNote?.();
                      }}
                      className="min-h-[44px] min-w-0 flex-1 rounded-2xl p-3.5 pr-1 text-left"
                    >
                      <p className="truncate text-sm font-semibold">{noteTitle}</p>
                      <p className="mt-1 line-clamp-2 text-xs" style={{ color: "var(--text-muted)" }}>
                        {previewText || t("emptyPreview")}
                      </p>
                      <p className="mt-2 text-xs font-medium" style={{ color: "var(--brand-primary)" }}>
                        {formatNoteDate(note.updatedAt, locale)}
                      </p>
                    </button>
                    <button
                      type="button"
                      disabled={isMutating}
                      aria-label={t("deleteNoteAria", { title: noteTitle })}
                      title={t("deleteNoteButton")}
                      onClick={() => setPendingDeleteNote(note)}
                      className="ssc-btn-danger mt-1.5 mr-1.5 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl disabled:opacity-50"
                      style={{ color: "var(--error-text)" }}
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                        <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
                      </svg>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t p-4 space-y-3" style={{ borderColor: "var(--border-subtle)" }}>
        <PreferencesBar compact />
        <button
          type="button"
          onClick={() => setShowSignOutDialog(true)}
          className="ssc-btn-danger min-h-[44px] w-full rounded-xl border px-4 py-2 text-sm font-semibold"
          style={{
            borderColor: "var(--error-border)",
            color: "var(--error-text)",
            backgroundColor: "transparent",
          }}
        >
          {t("signOut")}
        </button>
      </div>

      <ConfirmDialog
        open={showSignOutDialog}
        title={t("signOutConfirmTitle")}
        body={t("signOutConfirmBody")}
        confirmLabel={t("signOut")}
        cancelLabel={t("cancel")}
        onConfirm={() => {
          setShowSignOutDialog(false);
          signOut();
        }}
        onCancel={() => setShowSignOutDialog(false)}
        isDanger
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteNote)}
        title={t("deleteNoteConfirmTitle")}
        body={t("deleteNoteConfirmBody")}
        confirmLabel={t("deleteNote")}
        confirmCountdownLabel={(seconds) => t("deleteNoteCountdown", { seconds })}
        cancelLabel={t("cancel")}
        countdownMs={2000}
        onConfirm={() => {
          const targetId = pendingDeleteNote?.id;
          setPendingDeleteNote(null);
          if (targetId) removeNote(targetId);
        }}
        onCancel={() => setPendingDeleteNote(null)}
        isDanger
      />
    </aside>
  );
}
