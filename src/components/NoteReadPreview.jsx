import { useState } from "react";
import { useLocale } from "../context/LocaleContext.jsx";
import { useNotes } from "../context/NotesContext.jsx";
import { formatNoteDate } from "../utils/formatDate.js";
import { ConfirmDialog } from "./ConfirmDialog.jsx";

function renderSpans(spans = []) {
  return spans.map((span, idx) => {
    const styles = new Set(span.styles || []);
    const classNames = [
      styles.has("bold") ? "font-bold" : "",
      styles.has("italic") ? "italic" : "",
      styles.has("underline") ? "underline underline-offset-4" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <span key={idx} className={classNames || undefined}>
        {span.text}
      </span>
    );
  });
}

function renderBlocks(blocks = []) {
  const elements = [];
  let numberedCounter = 0;
  let alphaCounter = 0;

  blocks.forEach((block, index) => {
    const key = block.id || `block-${index}`;
    const content = renderSpans(block.spans);

    if (block.type !== "numbered_list") numberedCounter = 0;
    if (block.type !== "alpha_list") alphaCounter = 0;

    switch (block.type) {
      case "h1":
        elements.push(
          <h2 key={key} className="mt-4 text-2xl font-bold tracking-tight">
            {content}
          </h2>,
        );
        break;
      case "h2":
        elements.push(
          <h3 key={key} className="mt-3 text-xl font-bold">
            {content}
          </h3>,
        );
        break;
      case "h3":
        elements.push(
          <h4 key={key} className="mt-3 text-lg font-semibold">
            {content}
          </h4>,
        );
        break;
      case "bullet_list":
        elements.push(
          <div key={key} className="flex gap-2.5 pl-4 text-base leading-relaxed">
            <span aria-hidden="true">•</span>
            <p className="flex-1">{content}</p>
          </div>,
        );
        break;
      case "numbered_list":
        numberedCounter += 1;
        elements.push(
          <div key={key} className="flex gap-2.5 pl-4 text-base leading-relaxed">
            <span aria-hidden="true" className="font-medium">
              {numberedCounter}.
            </span>
            <p className="flex-1">{content}</p>
          </div>,
        );
        break;
      case "alpha_list": {
        const letter = String.fromCharCode(97 + (alphaCounter % 26));
        alphaCounter += 1;
        elements.push(
          <div key={key} className="flex gap-2.5 pl-4 text-base leading-relaxed">
            <span aria-hidden="true" className="font-medium">
              {letter}.
            </span>
            <p className="flex-1">{content}</p>
          </div>,
        );
        break;
      }
      default:
        elements.push(
          <p key={key} className="min-h-[1.5rem] text-base leading-relaxed">
            {content}
          </p>,
        );
        break;
    }
  });

  return elements;
}

export function NoteReadPreview() {
  const { locale, t } = useLocale();
  const { selectedNote, removeNote, isMutating } = useNotes();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  if (!selectedNote) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <div
          className="max-w-md rounded-3xl border p-8 text-center"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <h2 className="text-xl font-bold">{t("selectNotePromptTitle")}</h2>
          <p className="mt-2 text-sm" style={{ color: "var(--text-muted)" }}>
            {t("selectNotePromptBody")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-6 md:p-10">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="min-w-0 flex-1">
          <h2 className="text-3xl font-bold tracking-tight break-words">
            {selectedNote.title?.trim() || t("untitledNote")}
          </h2>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
            {formatNoteDate(selectedNote.updatedAt, locale)}
          </p>
        </div>

        <button
          type="button"
          disabled={isMutating}
          onClick={() => setShowDeleteDialog(true)}
          className="min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
          style={{
            borderColor: "var(--error-border)",
            color: "var(--error-text)",
            backgroundColor: "transparent",
          }}
        >
          {t("deleteNote")}
        </button>
      </div>

      <div
        className="rounded-2xl border px-4 py-3 text-sm"
        style={{
          backgroundColor: "var(--bg-subtle)",
          borderColor: "var(--border-subtle)",
          color: "var(--text-muted)",
        }}
      >
        {t("editorComingSoonNote")}
      </div>

      <div className="space-y-2">{renderBlocks(selectedNote.blocks)}</div>

      <ConfirmDialog
        open={showDeleteDialog}
        title={t("deleteNoteConfirmTitle")}
        body={t("deleteNoteConfirmBody")}
        confirmLabel={t("deleteNote")}
        cancelLabel={t("cancel")}
        onConfirm={() => {
          setShowDeleteDialog(false);
          removeNote(selectedNote.id);
        }}
        onCancel={() => setShowDeleteDialog(false)}
        isDanger
      />
    </article>
  );
}
