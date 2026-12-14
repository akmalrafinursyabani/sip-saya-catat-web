import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocale } from "../context/LocaleContext.jsx";
import { useNotes } from "../context/NotesContext.jsx";
import {
  applyTextDiffToSpans,
  blockPosToFlatOffset,
  blocksToFlatText,
  computeListPrefixes,
  detectListShortcut,
  flatOffsetToBlockPos,
  getActiveStylesAcrossBlocks,
  getBlockPlainText,
  handleBackspaceAtBlockStart,
  normalizeBlocks,
  replaceRangeAcrossBlocks,
  setBlockTypeAcrossRange,
  splitBlockAtOffset,
  toggleStyleAcrossBlocks,
} from "../utils/blockHelpers.js";
import { getErrorCopy } from "../utils/errorCopy.js";
import { formatNoteDate } from "../utils/formatDate.js";
import { ConfirmDialog } from "./ConfirmDialog.jsx";
import { FriendlyBanner } from "./FriendlyBanner.jsx";
import { RichTextDocument } from "./RichTextDocument.jsx";
import { RichTextToolbar } from "./RichTextToolbar.jsx";

const AUTOSAVE_DEBOUNCE_MS = 600;
const INITIAL_SELECTION = { anchor: 0, focus: 0, start: 0, end: 0 };

export function NoteEditor({ onMobileBack, onNoteDeleted } = {}) {
  const { locale, t } = useLocale();
  const { selectedNote, updateNoteLocal, saveNote, removeNote, isMutating } = useNotes();

  const [draftTitle, setDraftTitle] = useState("");
  const [draftBlocks, setDraftBlocks] = useState(() => normalizeBlocks([]));
  const [selection, setSelection] = useState(INITIAL_SELECTION);
  const [typingStyles, setTypingStyles] = useState(() => new Set());
  const [saveStatus, setSaveStatus] = useState("saved"); // "saved" | "unsaved" | "saving" | "error"
  const [saveError, setSaveError] = useState(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const titleInputId = useId();
  const docHandleRef = useRef(null);
  const draftBlocksRef = useRef(draftBlocks);
  draftBlocksRef.current = draftBlocks;

  const selectionRef = useRef(INITIAL_SELECTION);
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
      setSelection(INITIAL_SELECTION);
      selectionRef.current = INITIAL_SELECTION;
      setTypingStyles(new Set());
      setSaveStatus("saved");
      setSaveError(null);
      return;
    }

    const normalized = normalizeBlocks(selectedNote.blocks);
    setDraftTitle(selectedNote.title ?? "");
    setDraftBlocks(normalized);
    setSelection(INITIAL_SELECTION);
    selectionRef.current = INITIAL_SELECTION;
    setTypingStyles(new Set());
    setSaveStatus("saved");
    setSaveError(null);
  }, [selectedNote?.id, flushPendingSave]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reflect remote updates (e.g., edited on Android and refreshed) when editor has no unsaved edits
  useEffect(() => {
    if (!selectedNote || isDirtyRef.current) return;
    if (selectedNote.updatedAt && selectedNote.updatedAt !== lastSyncedUpdatedAtRef.current) {
      lastSyncedUpdatedAtRef.current = selectedNote.updatedAt;
      const normalized = normalizeBlocks(selectedNote.blocks);
      setDraftTitle(selectedNote.title ?? "");
      setDraftBlocks(normalized);
    }
  }, [selectedNote]);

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

  const registerDocHandle = useCallback((handle) => {
    docHandleRef.current = handle;
  }, []);

  const updateSelectionState = useCallback((nextSel) => {
    selectionRef.current = nextSel;
    setSelection(nextSel);
  }, []);

  const handleSelectionChange = useCallback((sel) => {
    const prev = selectionRef.current;
    const selectionMoved = prev.anchor !== sel.anchor || prev.focus !== sel.focus;

    selectionRef.current = sel;
    setSelection(sel);

    // Only sync typing styles from existing text when the caret/selection actually moved;
    // otherwise toggling Ctrl+B/I/U at a stationary caret would get overwritten immediately.
    if (selectionMoved) {
      setTypingStyles(getActiveStylesAcrossBlocks(draftBlocksRef.current, sel.start, sel.end));
    }
  }, []);

  const listPrefixes = useMemo(() => computeListPrefixes(draftBlocks), [draftBlocks]);

  const activeBlockType = useMemo(() => {
    const pos = flatOffsetToBlockPos(draftBlocks, selection.start);
    return draftBlocks[pos.blockIndex]?.type ?? "body";
  }, [draftBlocks, selection.start]);

  const activeToolbarStyles = useMemo(() => {
    if (selection.start < selection.end) {
      return getActiveStylesAcrossBlocks(draftBlocks, selection.start, selection.end);
    }
    return typingStyles;
  }, [draftBlocks, selection, typingStyles]);

  function handleTitleChange(nextTitle) {
    if (!selectedNote) return;
    const clamped = nextTitle.slice(0, 200);
    setDraftTitle(clamped);
    scheduleSave(selectedNote.id, clamped, draftBlocks);
  }

  function handleDomInput(snapshot, sel) {
    if (!selectedNote) return;
    const activeStylesList = [...typingStyles];

    const idsMatch =
      Array.isArray(snapshot.alignedIds) &&
      snapshot.alignedIds.length === draftBlocks.length &&
      snapshot.alignedIds.every((id, i) => id === draftBlocks[i].id);

    if (idsMatch) {
      let shortcutTrimmed = 0;
      const nextBlocks = draftBlocks.map((block, index) => {
        const nextLine = snapshot.lines[index] ?? "";
        if (nextLine === getBlockPlainText(block)) return block;

        const updatedSpans = applyTextDiffToSpans(block.spans, nextLine, activeStylesList);
        const candidate = { ...block, spans: updatedSpans };
        const shortcut = detectListShortcut(candidate);
        if (shortcut.matched) {
          shortcutTrimmed = shortcut.removedPrefixLength;
          return shortcut.block;
        }
        return candidate;
      });

      const nextAnchor = Math.max(0, sel.anchor - shortcutTrimmed);
      const nextFocus = Math.max(0, sel.focus - shortcutTrimmed);
      const adjustedSel = {
        anchor: nextAnchor,
        focus: nextFocus,
        start: Math.min(nextAnchor, nextFocus),
        end: Math.max(nextAnchor, nextFocus),
      };

      if (shortcutTrimmed > 0) {
        docHandleRef.current?.queueSelection(adjustedSel.anchor, adjustedSel.focus);
      }

      updateSelectionState(adjustedSel);
      setDraftBlocks(nextBlocks);
      scheduleSave(selectedNote.id, draftTitle, nextBlocks);
      return;
    }

    // Multi-block DOM mutation (e.g. typing over a cross-block selection or mobile IME edit)
    const oldFlat = blocksToFlatText(draftBlocks);
    const newFlat = snapshot.flatText;

    let prefixLen = 0;
    const minLen = Math.min(oldFlat.length, newFlat.length);
    while (prefixLen < minLen && oldFlat[prefixLen] === newFlat[prefixLen]) {
      prefixLen += 1;
    }

    let oldSuffixIdx = oldFlat.length;
    let newSuffixIdx = newFlat.length;
    while (
      oldSuffixIdx > prefixLen &&
      newSuffixIdx > prefixLen &&
      oldFlat[oldSuffixIdx - 1] === newFlat[newSuffixIdx - 1]
    ) {
      oldSuffixIdx -= 1;
      newSuffixIdx -= 1;
    }

    const insertedFlat = newFlat.slice(prefixLen, newSuffixIdx);
    const replaced = replaceRangeAcrossBlocks(
      draftBlocks,
      prefixLen,
      oldSuffixIdx,
      insertedFlat,
      activeStylesList,
    );

    const nextSel = {
      anchor: replaced.caretOffset,
      focus: replaced.caretOffset,
      start: replaced.caretOffset,
      end: replaced.caretOffset,
    };
    docHandleRef.current?.queueSelection(nextSel.anchor, nextSel.focus);
    updateSelectionState(nextSel);
    setDraftBlocks(replaced.blocks);
    scheduleSave(selectedNote.id, draftTitle, replaced.blocks);
  }

  function handleSelectBlockType(nextType) {
    if (!selectedNote) return;
    const liveSel = docHandleRef.current?.getSelection() ?? selectionRef.current;
    const nextBlocks = setBlockTypeAcrossRange(draftBlocks, liveSel.start, liveSel.end, nextType);
    docHandleRef.current?.queueSelection(liveSel.anchor, liveSel.focus);
    setDraftBlocks(nextBlocks);
    scheduleSave(selectedNote.id, draftTitle, nextBlocks);
  }

  function handleToggleInlineStyle(style, explicitSel = null) {
    if (!selectedNote) return;
    const liveSel = explicitSel ?? docHandleRef.current?.getSelection() ?? selectionRef.current;
    updateSelectionState(liveSel);

    if (liveSel.start < liveSel.end) {
      const nextBlocks = toggleStyleAcrossBlocks(draftBlocks, liveSel.start, liveSel.end, style);
      docHandleRef.current?.queueSelection(liveSel.anchor, liveSel.focus);
      setDraftBlocks(nextBlocks);
      setTypingStyles(getActiveStylesAcrossBlocks(nextBlocks, liveSel.start, liveSel.end));
      scheduleSave(selectedNote.id, draftTitle, nextBlocks);
    } else {
      setTypingStyles((prev) => {
        const next = new Set(prev);
        if (next.has(style)) next.delete(style);
        else next.add(style);
        return next;
      });
    }
  }

  function handleEnter(sel) {
    if (!selectedNote) return;
    let workingBlocks = draftBlocks;
    let caretFlat = sel.start;

    if (sel.start < sel.end) {
      const collapsed = replaceRangeAcrossBlocks(draftBlocks, sel.start, sel.end, "");
      workingBlocks = collapsed.blocks;
      caretFlat = collapsed.caretOffset;
    }

    const pos = flatOffsetToBlockPos(workingBlocks, caretFlat);
    const result = splitBlockAtOffset(workingBlocks[pos.blockIndex], pos.localOffset);

    let nextBlocks;
    let nextFlat;
    if (result.exitedList) {
      nextBlocks = workingBlocks.map((b, i) => (i === pos.blockIndex ? result.beforeBlock : b));
      nextFlat = blockPosToFlatOffset(nextBlocks, pos.blockIndex, 0);
    } else {
      nextBlocks = [
        ...workingBlocks.slice(0, pos.blockIndex),
        result.beforeBlock,
        result.afterBlock,
        ...workingBlocks.slice(pos.blockIndex + 1),
      ];
      nextFlat = blockPosToFlatOffset(nextBlocks, pos.blockIndex + 1, 0);
    }

    const nextSel = { anchor: nextFlat, focus: nextFlat, start: nextFlat, end: nextFlat };
    docHandleRef.current?.queueSelection(nextFlat, nextFlat);
    updateSelectionState(nextSel);
    setTypingStyles(new Set());
    setDraftBlocks(nextBlocks);
    scheduleSave(selectedNote.id, draftTitle, nextBlocks);
  }

  function handleBackspace(sel) {
    if (!selectedNote) return false;

    if (sel.start < sel.end) {
      const replaced = replaceRangeAcrossBlocks(draftBlocks, sel.start, sel.end, "");
      const nextSel = {
        anchor: replaced.caretOffset,
        focus: replaced.caretOffset,
        start: replaced.caretOffset,
        end: replaced.caretOffset,
      };
      docHandleRef.current?.queueSelection(nextSel.anchor, nextSel.focus);
      updateSelectionState(nextSel);
      setTypingStyles(
        getActiveStylesAcrossBlocks(replaced.blocks, nextSel.start, nextSel.end),
      );
      setDraftBlocks(replaced.blocks);
      scheduleSave(selectedNote.id, draftTitle, replaced.blocks);
      return true;
    }

    const pos = flatOffsetToBlockPos(draftBlocks, sel.start);
    if (pos.localOffset !== 0) return false;

    const prevBlock = pos.blockIndex > 0 ? draftBlocks[pos.blockIndex - 1] : null;
    const currBlock = draftBlocks[pos.blockIndex];
    const result = handleBackspaceAtBlockStart(prevBlock, currBlock);

    if (result.action === "noop") return false;

    let nextBlocks;
    let nextFlat;
    if (result.action === "convert_to_body") {
      nextBlocks = draftBlocks.map((b, i) => (i === pos.blockIndex ? result.updatedBlock : b));
      nextFlat = blockPosToFlatOffset(nextBlocks, pos.blockIndex, 0);
    } else {
      nextBlocks = [
        ...draftBlocks.slice(0, pos.blockIndex - 1),
        result.mergedBlock,
        ...draftBlocks.slice(pos.blockIndex + 1),
      ];
      nextFlat = blockPosToFlatOffset(nextBlocks, pos.blockIndex - 1, result.caretOffset);
    }

    const nextSel = { anchor: nextFlat, focus: nextFlat, start: nextFlat, end: nextFlat };
    docHandleRef.current?.queueSelection(nextFlat, nextFlat);
    updateSelectionState(nextSel);
    setDraftBlocks(nextBlocks);
    scheduleSave(selectedNote.id, draftTitle, nextBlocks);
    return true;
  }

  function handleDeleteKey(sel) {
    if (!selectedNote) return false;

    if (sel.start < sel.end) {
      const replaced = replaceRangeAcrossBlocks(draftBlocks, sel.start, sel.end, "");
      const nextSel = {
        anchor: replaced.caretOffset,
        focus: replaced.caretOffset,
        start: replaced.caretOffset,
        end: replaced.caretOffset,
      };
      docHandleRef.current?.queueSelection(nextSel.anchor, nextSel.focus);
      updateSelectionState(nextSel);
      setDraftBlocks(replaced.blocks);
      scheduleSave(selectedNote.id, draftTitle, replaced.blocks);
      return true;
    }

    const pos = flatOffsetToBlockPos(draftBlocks, sel.start);
    const blockLen = getBlockPlainText(draftBlocks[pos.blockIndex]).length;
    if (pos.localOffset === blockLen && pos.blockIndex < draftBlocks.length - 1) {
      const replaced = replaceRangeAcrossBlocks(draftBlocks, sel.start, sel.start + 1, "");
      const nextSel = {
        anchor: replaced.caretOffset,
        focus: replaced.caretOffset,
        start: replaced.caretOffset,
        end: replaced.caretOffset,
      };
      docHandleRef.current?.queueSelection(nextSel.anchor, nextSel.focus);
      updateSelectionState(nextSel);
      setDraftBlocks(replaced.blocks);
      scheduleSave(selectedNote.id, draftTitle, replaced.blocks);
      return true;
    }

    return false;
  }

  function handlePastePlainText(pastedText, sel) {
    if (!selectedNote) return;
    const replaced = replaceRangeAcrossBlocks(
      draftBlocks,
      sel.start,
      sel.end,
      pastedText,
      [...typingStyles],
    );
    const nextSel = {
      anchor: replaced.caretOffset,
      focus: replaced.caretOffset,
      start: replaced.caretOffset,
      end: replaced.caretOffset,
    };
    docHandleRef.current?.queueSelection(nextSel.anchor, nextSel.focus);
    updateSelectionState(nextSel);
    setDraftBlocks(replaced.blocks);
    scheduleSave(selectedNote.id, draftTitle, replaced.blocks);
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
    <article className="mx-auto flex w-full max-w-3xl shrink-0 flex-col gap-4 p-5 md:p-8">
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
          className="ssc-btn-danger inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold disabled:opacity-50"
          style={{
            borderColor: "var(--error-border)",
            color: "var(--error-text)",
            backgroundColor: "transparent",
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
            <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
          </svg>
          {t("deleteNoteButton")}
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
        activeBlockType={activeBlockType}
        activeStyles={activeToolbarStyles}
        onSelectBlockType={handleSelectBlockType}
        onToggleInlineStyle={(style) => handleToggleInlineStyle(style)}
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
            if (event.key === "Enter") {
              event.preventDefault();
              docHandleRef.current?.focusAt(0, 0);
            }
          }}
          placeholder={t("noteTitlePlaceholder")}
          className="w-full border-0 bg-transparent px-1 py-1 text-3xl font-bold tracking-tight focus:outline-none"
          style={{ color: "var(--text-primary)" }}
        />
      </div>

      <RichTextDocument
        blocks={draftBlocks}
        listPrefixes={listPrefixes}
        placeholder={t("noteBodyPlaceholder")}
        registerHandle={registerDocHandle}
        onSelectionChange={handleSelectionChange}
        onDomInput={handleDomInput}
        onToggleInlineStyle={handleToggleInlineStyle}
        onEnter={handleEnter}
        onBackspace={handleBackspace}
        onDeleteKey={handleDeleteKey}
        onPastePlainText={handlePastePlainText}
      />

      <ConfirmDialog
        open={showDeleteDialog}
        title={t("deleteNoteConfirmTitle")}
        body={t("deleteNoteConfirmBody")}
        confirmLabel={t("deleteNote")}
        confirmCountdownLabel={(seconds) => t("deleteNoteCountdown", { seconds })}
        cancelLabel={t("cancel")}
        countdownMs={2000}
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
