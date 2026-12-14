import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocale } from "../context/LocaleContext.jsx";
import { useNotes } from "../context/NotesContext.jsx";
import {
  applyTextDiffToSpans,
  computeListPrefixes,
  detectListShortcut,
  getActiveStylesAtRange,
  getBlockPlainText,
  handleBackspaceAtBlockStart,
  normalizeBlocks,
  splitBlockAtOffset,
  toggleSpanStyle,
} from "../utils/blockHelpers.js";
import { getErrorCopy } from "../utils/errorCopy.js";
import { formatNoteDate } from "../utils/formatDate.js";
import { ConfirmDialog } from "./ConfirmDialog.jsx";
import { FriendlyBanner } from "./FriendlyBanner.jsx";
import { RichTextBlock } from "./RichTextBlock.jsx";
import { RichTextToolbar } from "./RichTextToolbar.jsx";

const AUTOSAVE_DEBOUNCE_MS = 600;

export function NoteEditor({ onMobileBack, onNoteDeleted } = {}) {
  const { locale, t } = useLocale();
  const { selectedNote, updateNoteLocal, saveNote, removeNote, isMutating } = useNotes();

  const [draftTitle, setDraftTitle] = useState("");
  const [draftBlocks, setDraftBlocks] = useState(() => normalizeBlocks([]));
  const [activeBlockId, setActiveBlockId] = useState(null);
  const [selectionRange, setSelectionRange] = useState({ start: 0, end: 0 });
  const [typingStyles, setTypingStyles] = useState(() => new Set());
  const [saveStatus, setSaveStatus] = useState("saved"); // "saved" | "unsaved" | "saving" | "error"
  const [saveError, setSaveError] = useState(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const titleInputId = useId();
  const blockHandlesRef = useRef(new Map());
  const selectionRef = useRef({ blockId: null, start: 0, end: 0 });
  const saveTimerRef = useRef(null);
  const activeNoteIdRef = useRef(null);
  const lastSyncedUpdatedAtRef = useRef(null);
  const pendingDraftRef = useRef(null);
  const isDirtyRef = useRef(false);

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingDraftRef.current;
    if (!pending || !isDirtyRef.current) return;

    isDirtyRef.current = false;
    setSaveStatus("saving");
    setSaveError(null);
    try {
      const saved = await saveNote(pending.noteId, {
        title: pending.title,
        blocks: pending.blocks,
      });
      if (saved?.updatedAt) {
        lastSyncedUpdatedAtRef.current = saved.updatedAt;
      }
      if (!isDirtyRef.current) {
        setSaveStatus("saved");
      }
    } catch (err) {
      isDirtyRef.current = true;
      setSaveStatus("error");
      setSaveError(err);
    }
  }, [saveNote]);

  // Sync draft whenever the selected note ID changes (flushing previous note first)
  useEffect(() => {
    const nextId = selectedNote?.id ?? null;
    if (activeNoteIdRef.current && activeNoteIdRef.current !== nextId && isDirtyRef.current) {
      flushPendingSave();
    }

    activeNoteIdRef.current = nextId;
    lastSyncedUpdatedAtRef.current = selectedNote?.updatedAt ?? null;
    pendingDraftRef.current = null;
    isDirtyRef.current = false;

    if (!selectedNote) {
      setDraftTitle("");
      setDraftBlocks(normalizeBlocks([]));
      setActiveBlockId(null);
      setTypingStyles(new Set());
      setSaveStatus("saved");
      setSaveError(null);
      return;
    }

    const normalized = normalizeBlocks(selectedNote.blocks);
    setDraftTitle(selectedNote.title ?? "");
    setDraftBlocks(normalized);
    const firstId = normalized[0]?.id ?? null;
    setActiveBlockId(firstId);
    setSelectionRange({ start: 0, end: 0 });
    selectionRef.current = { blockId: firstId, start: 0, end: 0 };
    setTypingStyles(new Set());
    setSaveStatus("saved");
    setSaveError(null);
  }, [selectedNote?.id, flushPendingSave]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reflect remote updates (e.g., edited on Android and refreshed) when editor has no unsaved local edits
  useEffect(() => {
    if (!selectedNote || isDirtyRef.current) return;
    if (selectedNote.updatedAt && selectedNote.updatedAt !== lastSyncedUpdatedAtRef.current) {
      lastSyncedUpdatedAtRef.current = selectedNote.updatedAt;
      const normalized = normalizeBlocks(selectedNote.blocks);
      setDraftTitle(selectedNote.title ?? "");
      setDraftBlocks(normalized);
      setActiveBlockId((curr) =>
        curr && normalized.some((b) => b.id === curr) ? curr : normalized[0]?.id ?? null,
      );
    }
  }, [selectedNote]);

  // Flush pending edits on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const scheduleSave = useCallback(
    (noteId, title, blocks) => {
      updateNoteLocal(noteId, { title, blocks });
      pendingDraftRef.current = { noteId, title, blocks };
      isDirtyRef.current = true;
      setSaveStatus("unsaved");
      setSaveError(null);

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = setTimeout(() => {
        flushPendingSave();
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [updateNoteLocal, flushPendingSave],
  );

  const registerBlockHandle = useCallback((blockId, handle) => {
    if (handle) {
      blockHandlesRef.current.set(blockId, handle);
    } else {
      blockHandlesRef.current.delete(blockId);
    }
  }, []);

  const focusBlockAfterRender = useCallback((blockId, offset) => {
    setActiveBlockId(blockId);
    setSelectionRange({ start: offset, end: offset });
    selectionRef.current = { blockId, start: offset, end: offset };
    setTimeout(() => {
      blockHandlesRef.current.get(blockId)?.focusAt(offset, offset);
    }, 0);
  }, []);

  const activeBlock = useMemo(
    () => draftBlocks.find((b) => b.id === activeBlockId) ?? draftBlocks[0] ?? null,
    [draftBlocks, activeBlockId],
  );

  const listPrefixes = useMemo(() => computeListPrefixes(draftBlocks), [draftBlocks]);

  const activeToolbarStyles = useMemo(() => {
    if (!activeBlock) return new Set();
    if (selectionRange.start < selectionRange.end) {
      return getActiveStylesAtRange(activeBlock.spans, selectionRange.start, selectionRange.end);
    }
    return typingStyles;
  }, [activeBlock, selectionRange, typingStyles]);

  function handleTitleChange(nextTitle) {
    if (!selectedNote) return;
    const clamped = nextTitle.slice(0, 200);
    setDraftTitle(clamped);
    scheduleSave(selectedNote.id, clamped, draftBlocks);
  }

  function handleFocusBlock(blockId) {
    setActiveBlockId(blockId);
  }

  function handleSelectionChange(blockId, offsets) {
    const prev = selectionRef.current;
    const selectionMoved =
      prev.blockId !== blockId || prev.start !== offsets.start || prev.end !== offsets.end;

    selectionRef.current = { blockId, start: offsets.start, end: offsets.end };
    setActiveBlockId(blockId);
    setSelectionRange(offsets);

    // Only sync typing styles from existing text when the caret/selection actually moved;
    // otherwise keyup after Ctrl+B/I/U would immediately overwrite the toggled style!
    if (selectionMoved) {
      const block = draftBlocks.find((b) => b.id === blockId);
      if (block) {
        setTypingStyles(getActiveStylesAtRange(block.spans, offsets.start, offsets.end));
      }
    }
  }

  function handleTextInput(blockId, nextText, offsets) {
    if (!selectedNote) return;
    const activeStylesList = [...typingStyles];

    let shortcutTrimmed = 0;
    const nextBlocks = draftBlocks.map((block) => {
      if (block.id !== blockId) return block;
      const updatedSpans = applyTextDiffToSpans(block.spans, nextText, activeStylesList);
      const candidate = { ...block, spans: updatedSpans };
      const shortcut = detectListShortcut(candidate);
      if (shortcut.matched) {
        shortcutTrimmed = shortcut.removedPrefixLength;
        return shortcut.block;
      }
      return candidate;
    });

    const adjustedStart = Math.max(0, offsets.start - shortcutTrimmed);
    const adjustedEnd = Math.max(0, offsets.end - shortcutTrimmed);
    if (shortcutTrimmed > 0) {
      blockHandlesRef.current.get(blockId)?.queueSelection(adjustedStart, adjustedEnd);
    }

    selectionRef.current = { blockId, start: adjustedStart, end: adjustedEnd };
    setDraftBlocks(nextBlocks);
    setSelectionRange({ start: adjustedStart, end: adjustedEnd });
    scheduleSave(selectedNote.id, draftTitle, nextBlocks);
  }

  function handleSelectBlockType(nextType) {
    if (!selectedNote || !activeBlock) return;
    const nextBlocks = draftBlocks.map((block) =>
      block.id === activeBlock.id ? { ...block, type: nextType } : block,
    );
    setDraftBlocks(nextBlocks);
    scheduleSave(selectedNote.id, draftTitle, nextBlocks);
  }

  function handleToggleInlineStyle(blockId, style, explicitOffsets = null) {
    if (!selectedNote) return;
    const targetId = blockId ?? activeBlock?.id;
    const targetBlock = draftBlocks.find((b) => b.id === targetId);
    if (!targetBlock) return;

    const offsets =
      explicitOffsets ??
      blockHandlesRef.current.get(targetId)?.getSelectionOffsets() ??
      selectionRange;

    selectionRef.current = { blockId: targetId, start: offsets.start, end: offsets.end };
    setSelectionRange(offsets);

    if (offsets.start < offsets.end) {
      const nextSpans = toggleSpanStyle(targetBlock.spans, offsets.start, offsets.end, style);
      const nextBlocks = draftBlocks.map((block) =>
        block.id === targetId ? { ...block, spans: nextSpans } : block,
      );
      blockHandlesRef.current.get(targetId)?.queueSelection(offsets.start, offsets.end);
      setDraftBlocks(nextBlocks);
      setTypingStyles(getActiveStylesAtRange(nextSpans, offsets.start, offsets.end));
      scheduleSave(selectedNote.id, draftTitle, nextBlocks);
    } else {
      // Collapsed cursor: toggle active typing style for upcoming keystrokes
      setTypingStyles((prev) => {
        const next = new Set(prev);
        if (next.has(style)) next.delete(style);
        else next.add(style);
        return next;
      });
    }
  }

  function handleEnter(blockId, offset) {
    if (!selectedNote) return;
    const idx = draftBlocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return;

    const result = splitBlockAtOffset(draftBlocks[idx], offset);
    if (result.exitedList) {
      const nextBlocks = draftBlocks.map((b, i) => (i === idx ? result.beforeBlock : b));
      setDraftBlocks(nextBlocks);
      scheduleSave(selectedNote.id, draftTitle, nextBlocks);
      focusBlockAfterRender(result.beforeBlock.id, 0);
      return;
    }

    const nextBlocks = [
      ...draftBlocks.slice(0, idx),
      result.beforeBlock,
      result.afterBlock,
      ...draftBlocks.slice(idx + 1),
    ];
    setDraftBlocks(nextBlocks);
    setTypingStyles(new Set());
    scheduleSave(selectedNote.id, draftTitle, nextBlocks);
    focusBlockAfterRender(result.afterBlock.id, 0);
  }

  function handleBackspaceAtStart(blockId) {
    if (!selectedNote) return;
    const idx = draftBlocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return;

    const prevBlock = idx > 0 ? draftBlocks[idx - 1] : null;
    const currBlock = draftBlocks[idx];
    const result = handleBackspaceAtBlockStart(prevBlock, currBlock);

    if (result.action === "noop") return;

    if (result.action === "convert_to_body") {
      const nextBlocks = draftBlocks.map((b, i) => (i === idx ? result.updatedBlock : b));
      setDraftBlocks(nextBlocks);
      scheduleSave(selectedNote.id, draftTitle, nextBlocks);
      focusBlockAfterRender(result.updatedBlock.id, 0);
      return;
    }

    const nextBlocks = [
      ...draftBlocks.slice(0, idx - 1),
      result.mergedBlock,
      ...draftBlocks.slice(idx + 1),
    ];
    setDraftBlocks(nextBlocks);
    scheduleSave(selectedNote.id, draftTitle, nextBlocks);
    focusBlockAfterRender(result.mergedBlock.id, result.caretOffset);
  }

  function handleNavigateBlock(blockId, direction) {
    const idx = draftBlocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return;

    if (direction === "up" && idx > 0) {
      const prev = draftBlocks[idx - 1];
      focusBlockAfterRender(prev.id, getBlockPlainText(prev).length);
    } else if (direction === "down" && idx < draftBlocks.length - 1) {
      const next = draftBlocks[idx + 1];
      focusBlockAfterRender(next.id, 0);
    }
  }

  function handleCanvasFillerClick() {
    const lastBlock = draftBlocks[draftBlocks.length - 1];
    if (!lastBlock) return;
    const len = getBlockPlainText(lastBlock).length;
    focusBlockAfterRender(lastBlock.id, len);
  }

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

  const saveErrorCopy = getErrorCopy(saveError, t);
  const statusLabel =
    saveStatus === "saving"
      ? t("saveStatusSaving")
      : saveStatus === "unsaved"
        ? t("saveStatusUnsaved")
        : saveStatus === "error"
          ? t("saveStatusError")
          : t("saveStatusSaved");

  return (
    <article className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-4 p-5 md:p-8">
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
          {onMobileBack && (
            <button
              type="button"
              aria-label={t("backToNotesAria")}
              onClick={async () => {
                await flushPendingSave();
                onMobileBack();
              }}
              className="ssc-btn-surface inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold md:hidden"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-primary)",
              }}
            >
              <span aria-hidden="true">←</span>
              {t("backToNotes")}
            </button>
          )}
          <span
            role="status"
            aria-live="polite"
            className="inline-flex items-center rounded-full px-3 py-1"
            style={{
              backgroundColor:
                saveStatus === "error" ? "var(--error-bg)" : "var(--brand-container)",
              color:
                saveStatus === "error" ? "var(--error-text)" : "var(--brand-on-container)",
            }}
          >
            {statusLabel}
          </span>
          <span style={{ color: "var(--text-muted)" }}>
            {formatNoteDate(selectedNote.updatedAt, locale)}
          </span>
        </div>

        <button
          type="button"
          disabled={isMutating}
          onClick={() => setShowDeleteDialog(true)}
          className="ssc-btn-danger min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold disabled:opacity-50"
          style={{
            borderColor: "var(--error-border)",
            color: "var(--error-text)",
            backgroundColor: "transparent",
          }}
        >
          {t("deleteNote")}
        </button>
      </div>

      {saveErrorCopy && (
        <FriendlyBanner
          title={saveErrorCopy.title}
          message={saveErrorCopy.message}
          actionLabel={t("actionRetry")}
          onAction={flushPendingSave}
          isError
        />
      )}

      <RichTextToolbar
        activeBlockType={activeBlock?.type ?? "body"}
        activeStyles={activeToolbarStyles}
        onSelectBlockType={handleSelectBlockType}
        onToggleInlineStyle={(style) => handleToggleInlineStyle(activeBlock?.id, style)}
      />

      <div>
        <label htmlFor={titleInputId} className="visually-hidden">
          {t("noteTitleLabel")}
        </label>
        <input
          id={titleInputId}
          type="text"
          maxLength={200}
          value={draftTitle}
          onChange={(event) => handleTitleChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && draftBlocks[0]) {
              event.preventDefault();
              focusBlockAfterRender(draftBlocks[0].id, 0);
            }
          }}
          placeholder={t("noteTitlePlaceholder")}
          className="w-full border-0 bg-transparent px-1 py-1 text-3xl font-bold tracking-tight focus:outline-none"
          style={{ color: "var(--text-primary)" }}
        />
      </div>

      <div className="flex flex-1 flex-col gap-1.5">
        {draftBlocks.map((block, index) => (
          <RichTextBlock
            key={block.id}
            block={block}
            listPrefix={listPrefixes[index]}
            placeholder={index === 0 ? t("noteBodyPlaceholder") : ""}
            registerHandle={registerBlockHandle}
            onFocusBlock={handleFocusBlock}
            onSelectionChange={handleSelectionChange}
            onTextInput={handleTextInput}
            onToggleInlineStyle={handleToggleInlineStyle}
            onEnter={handleEnter}
            onBackspaceAtStart={handleBackspaceAtStart}
            onNavigateBlock={handleNavigateBlock}
          />
        ))}

        <div
          aria-hidden="true"
          onClick={handleCanvasFillerClick}
          className="min-h-[12rem] flex-1 cursor-text"
        />
      </div>

      <ConfirmDialog
        open={showDeleteDialog}
        title={t("deleteNoteConfirmTitle")}
        body={t("deleteNoteConfirmBody")}
        confirmLabel={t("deleteNote")}
        cancelLabel={t("cancel")}
        onConfirm={async () => {
          setShowDeleteDialog(false);
          if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
          }
          isDirtyRef.current = false;
          const removed = await removeNote(selectedNote.id);
          if (removed) onNoteDeleted?.();
        }}
        onCancel={() => setShowDeleteDialog(false)}
        isDanger
      />
    </article>
  );
}
