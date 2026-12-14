export const BLOCK_TYPES = [
  "h1",
  "h2",
  "h3",
  "body",
  "bullet_list",
  "numbered_list",
  "alpha_list",
];

export const INLINE_STYLES = ["bold", "italic", "underline"];

const BLOCK_TYPE_SET = new Set(BLOCK_TYPES);
const INLINE_STYLE_SET = new Set(INLINE_STYLES);

let blockCounter = 0;

export function createBlockId() {
  blockCounter += 1;
  return `blk_${Date.now()}_${blockCounter}`;
}

export function normalizeStyles(styles = []) {
  const unique = new Set();
  for (const style of styles) {
    if (INLINE_STYLE_SET.has(style)) {
      unique.add(style);
    }
  }
  return INLINE_STYLES.filter((style) => unique.has(style));
}

function sameStyles(a = [], b = []) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Normalizes spans so adjacent spans with identical styles merge cleanly,
 * styles are deduplicated in canonical order, and empty blocks always keep
 * one empty span (required by the API Zod validator `.min(1)`).
 */
export function normalizeSpans(spans = []) {
  const merged = [];

  for (const rawSpan of spans) {
    const text = typeof rawSpan?.text === "string" ? rawSpan.text : "";
    const styles = normalizeStyles(rawSpan?.styles ?? []);
    if (text.length === 0) continue;

    const last = merged[merged.length - 1];
    if (last && sameStyles(last.styles, styles)) {
      last.text += text;
    } else {
      merged.push({ text, styles });
    }
  }

  if (merged.length === 0) {
    return [{ text: "", styles: [] }];
  }

  return merged;
}

export function createBlock(type = "body", text = "", styles = []) {
  const safeType = BLOCK_TYPE_SET.has(type) ? type : "body";
  return {
    id: createBlockId(),
    type: safeType,
    spans: normalizeSpans([{ text, styles }]),
  };
}

export function normalizeBlocks(blocks = []) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return [createBlock("body", "")];
  }

  return blocks.slice(0, 500).map((block) => {
    const safeId =
      typeof block?.id === "string" && block.id.trim().length > 0
        ? block.id.trim().slice(0, 64)
        : createBlockId();
    const safeType = BLOCK_TYPE_SET.has(block?.type) ? block.type : "body";
    return {
      id: safeId,
      type: safeType,
      spans: normalizeSpans(block?.spans ?? []),
    };
  });
}

export function getBlockPlainText(block) {
  return (block?.spans ?? []).map((span) => span.text ?? "").join("");
}

/**
 * Expands spans into per-character style arrays for exact offset edits.
 */
function expandSpansToChars(spans) {
  const chars = [];
  for (const span of normalizeSpans(spans)) {
    for (let i = 0; i < span.text.length; i += 1) {
      chars.push({ ch: span.text[i], styles: [...span.styles] });
    }
  }
  return chars;
}

function collapseCharsToSpans(chars) {
  if (chars.length === 0) {
    return [{ text: "", styles: [] }];
  }
  const raw = chars.map(({ ch, styles }) => ({ text: ch, styles }));
  return normalizeSpans(raw);
}

/**
 * Returns the Set of inline styles active across `[start, end]`.
 * - For a highlighted range (`start < end`): active iff every character has the style.
 * - For a collapsed cursor (`start === end`): inherits the character immediately before
 *   the cursor (or index 0 when cursor is at the start).
 */
export function getActiveStylesAtRange(spans, start, end) {
  const chars = expandSpansToChars(spans);
  if (chars.length === 0) return new Set();

  const clampedStart = Math.max(0, Math.min(start, chars.length));
  const clampedEnd = Math.max(clampedStart, Math.min(end, chars.length));

  if (clampedStart === clampedEnd) {
    const probeIndex = clampedStart > 0 ? clampedStart - 1 : 0;
    return new Set(chars[probeIndex]?.styles ?? []);
  }

  const active = new Set();
  for (const style of INLINE_STYLES) {
    let allHaveStyle = true;
    for (let i = clampedStart; i < clampedEnd; i += 1) {
      if (!chars[i].styles.includes(style)) {
        allHaveStyle = false;
        break;
      }
    }
    if (allHaveStyle) active.add(style);
  }
  return active;
}

/**
 * Toggles an inline style ("bold" | "italic" | "underline") across `[start, end]`.
 */
export function toggleSpanStyle(spans, start, end, style) {
  if (!INLINE_STYLE_SET.has(style)) return normalizeSpans(spans);

  const chars = expandSpansToChars(spans);
  const clampedStart = Math.max(0, Math.min(start, chars.length));
  const clampedEnd = Math.max(clampedStart, Math.min(end, chars.length));

  if (clampedStart === clampedEnd) {
    return normalizeSpans(spans);
  }

  let allHaveStyle = true;
  for (let i = clampedStart; i < clampedEnd; i += 1) {
    if (!chars[i].styles.includes(style)) {
      allHaveStyle = false;
      break;
    }
  }

  for (let i = clampedStart; i < clampedEnd; i += 1) {
    const current = new Set(chars[i].styles);
    if (allHaveStyle) {
      current.delete(style);
    } else {
      current.add(style);
    }
    chars[i].styles = normalizeStyles([...current]);
  }

  return collapseCharsToSpans(chars);
}

/**
 * Applies a plain-text change (`nextText`) onto existing rich `spans` using a minimal
 * prefix/suffix diff so untouched characters keep their exact inline formatting.
 * Newly inserted characters receive `activeTypingStyles` (if provided) or inherit
 * the adjacent character's styles.
 */
export function applyTextDiffToSpans(spans, nextText, activeTypingStyles = null) {
  const safeNext = typeof nextText === "string" ? nextText : "";
  const oldChars = expandSpansToChars(spans);
  const oldText = oldChars.map((c) => c.ch).join("");

  if (oldText === safeNext) {
    return normalizeSpans(spans);
  }

  let prefixLen = 0;
  const minLen = Math.min(oldText.length, safeNext.length);
  while (prefixLen < minLen && oldText[prefixLen] === safeNext[prefixLen]) {
    prefixLen += 1;
  }

  let oldSuffixIdx = oldText.length;
  let nextSuffixIdx = safeNext.length;
  while (
    oldSuffixIdx > prefixLen &&
    nextSuffixIdx > prefixLen &&
    oldText[oldSuffixIdx - 1] === safeNext[nextSuffixIdx - 1]
  ) {
    oldSuffixIdx -= 1;
    nextSuffixIdx -= 1;
  }

  const insertedText = safeNext.slice(prefixLen, nextSuffixIdx);
  let insertStyles;
  if (Array.isArray(activeTypingStyles)) {
    insertStyles = normalizeStyles(activeTypingStyles);
  } else if (prefixLen > 0) {
    insertStyles = [...oldChars[prefixLen - 1].styles];
  } else if (oldSuffixIdx < oldChars.length) {
    insertStyles = [...oldChars[oldSuffixIdx].styles];
  } else {
    insertStyles = [];
  }

  const nextChars = [
    ...oldChars.slice(0, prefixLen),
    ...Array.from(insertedText, (ch) => ({ ch, styles: [...insertStyles] })),
    ...oldChars.slice(oldSuffixIdx),
  ];

  return collapseCharsToSpans(nextChars);
}

/**
 * Strips the first `count` characters from a block's spans cleanly.
 */
function trimLeadingChars(spans, count) {
  const chars = expandSpansToChars(spans);
  return collapseCharsToSpans(chars.slice(count));
}

/**
 * Detects markdown-style list shortcuts ("- ", "1. ", "a. ") at the start of a `body` block,
 * mirroring Android & Google Docs behavior.
 */
export function detectListShortcut(block) {
  if (!block || block.type !== "body") {
    return { matched: false, block, removedPrefixLength: 0 };
  }

  const text = getBlockPlainText(block);
  const rules = [
    { prefix: "- ", type: "bullet_list" },
    { prefix: "1. ", type: "numbered_list" },
    { prefix: "a. ", type: "alpha_list" },
  ];

  for (const rule of rules) {
    if (text.startsWith(rule.prefix)) {
      return {
        matched: true,
        removedPrefixLength: rule.prefix.length,
        block: {
          ...block,
          type: rule.type,
          spans: trimLeadingChars(block.spans, rule.prefix.length),
        },
      };
    }
  }

  return { matched: false, block, removedPrefixLength: 0 };
}

/**
 * Splits a block at `offset` when the user presses Enter.
 * - Empty list item exits the list back to `"body"` instead of adding another bullet.
 * - Non-empty list item continues the same list type.
 * - Headings transition into a `"body"` block on the next line.
 */
export function splitBlockAtOffset(block, offset) {
  const chars = expandSpansToChars(block.spans);
  const isList =
    block.type === "bullet_list" ||
    block.type === "numbered_list" ||
    block.type === "alpha_list";

  if (isList && chars.length === 0) {
    return {
      exitedList: true,
      beforeBlock: { ...block, type: "body", spans: [{ text: "", styles: [] }] },
      afterBlock: null,
    };
  }

  const clamped = Math.max(0, Math.min(offset, chars.length));
  const beforeSpans = collapseCharsToSpans(chars.slice(0, clamped));
  const afterSpans = collapseCharsToSpans(chars.slice(clamped));
  const nextType = isList ? block.type : "body";

  return {
    exitedList: false,
    beforeBlock: {
      ...block,
      spans: beforeSpans,
    },
    afterBlock: {
      id: createBlockId(),
      type: nextType,
      spans: afterSpans,
    },
  };
}

/**
 * Handles Backspace at offset 0 of `currBlock`:
 * - If `currBlock` is a list or heading, first converts it back to `"body"`.
 * - Otherwise merges `currBlock` onto the end of `prevBlock` and returns the new caret offset.
 */
export function handleBackspaceAtBlockStart(prevBlock, currBlock) {
  if (currBlock.type !== "body") {
    return {
      action: "convert_to_body",
      updatedBlock: { ...currBlock, type: "body" },
    };
  }

  if (!prevBlock) {
    return { action: "noop" };
  }

  const prevChars = expandSpansToChars(prevBlock.spans);
  const currChars = expandSpansToChars(currBlock.spans);

  return {
    action: "merge",
    caretOffset: prevChars.length,
    mergedBlock: {
      ...prevBlock,
      spans: collapseCharsToSpans([...prevChars, ...currChars]),
    },
  };
}

/**
 * Computes visual list prefixes ("•", "1.", "a.") for consecutive list blocks.
 */
export function computeListPrefixes(blocks = []) {
  let numberedCounter = 0;
  let alphaCounter = 0;

  return blocks.map((block) => {
    if (block.type !== "numbered_list") numberedCounter = 0;
    if (block.type !== "alpha_list") alphaCounter = 0;

    if (block.type === "bullet_list") return "•";
    if (block.type === "numbered_list") {
      numberedCounter += 1;
      return `${numberedCounter}.`;
    }
    if (block.type === "alpha_list") {
      const letter = String.fromCharCode(97 + (alphaCounter % 26));
      alphaCounter += 1;
      return `${letter}.`;
    }
    return null;
  });
}

/**
 * Joins all blocks into a single flat string with `\n` separators (mirroring Android's DocumentEditor).
 */
export function blocksToFlatText(blocks = []) {
  return blocks.map((block) => getBlockPlainText(block)).join("\n");
}

/**
 * Maps a flat document offset (counting 1 virtual `\n` between adjacent blocks)
 * to `{ blockIndex, localOffset }`.
 */
export function flatOffsetToBlockPos(blocks = [], flatOffset = 0) {
  if (blocks.length === 0) return { blockIndex: 0, localOffset: 0 };

  let remaining = Math.max(0, flatOffset);
  for (let i = 0; i < blocks.length; i += 1) {
    const len = getBlockPlainText(blocks[i]).length;
    if (remaining <= len || i === blocks.length - 1) {
      return { blockIndex: i, localOffset: Math.min(remaining, len) };
    }
    remaining -= len + 1;
  }
  const lastIdx = blocks.length - 1;
  return { blockIndex: lastIdx, localOffset: getBlockPlainText(blocks[lastIdx]).length };
}

/**
 * Maps `{ blockIndex, localOffset }` back to a flat document offset.
 */
export function blockPosToFlatOffset(blocks = [], blockIndex = 0, localOffset = 0) {
  let offset = 0;
  const clampedBlock = Math.max(0, Math.min(blockIndex, Math.max(0, blocks.length - 1)));
  for (let i = 0; i < clampedBlock; i += 1) {
    offset += getBlockPlainText(blocks[i]).length + 1;
  }
  const blockLen = blocks[clampedBlock] ? getBlockPlainText(blocks[clampedBlock]).length : 0;
  return offset + Math.max(0, Math.min(localOffset, blockLen));
}

/**
 * Returns the Set of inline styles active across a flat document selection `[startFlat, endFlat]`.
 * Works seamlessly across both single-block and multi-block selections.
 */
export function getActiveStylesAcrossBlocks(blocks = [], startFlat = 0, endFlat = startFlat) {
  if (blocks.length === 0) return new Set();
  const minFlat = Math.min(startFlat, endFlat);
  const maxFlat = Math.max(startFlat, endFlat);

  const startPos = flatOffsetToBlockPos(blocks, minFlat);
  const endPos = flatOffsetToBlockPos(blocks, maxFlat);

  if (startPos.blockIndex === endPos.blockIndex) {
    return getActiveStylesAtRange(
      blocks[startPos.blockIndex].spans,
      startPos.localOffset,
      endPos.localOffset,
    );
  }

  // Multi-block highlighted range: a style is active iff every selected character has it
  const selectedChars = [];
  for (let i = startPos.blockIndex; i <= endPos.blockIndex; i += 1) {
    const chars = expandSpansToChars(blocks[i].spans);
    const from = i === startPos.blockIndex ? startPos.localOffset : 0;
    const to = i === endPos.blockIndex ? endPos.localOffset : chars.length;
    for (let c = from; c < to; c += 1) {
      selectedChars.push(chars[c]);
    }
  }

  if (selectedChars.length === 0) return new Set();

  const active = new Set();
  for (const style of INLINE_STYLES) {
    if (selectedChars.every((ch) => ch.styles.includes(style))) {
      active.add(style);
    }
  }
  return active;
}

/**
 * Toggles an inline style across a flat document selection `[startFlat, endFlat]`,
 * spanning one or multiple blocks cleanly.
 */
export function toggleStyleAcrossBlocks(blocks = [], startFlat = 0, endFlat = startFlat, style) {
  if (!INLINE_STYLE_SET.has(style) || blocks.length === 0) return blocks;
  const minFlat = Math.min(startFlat, endFlat);
  const maxFlat = Math.max(startFlat, endFlat);
  if (minFlat === maxFlat) return blocks;

  const startPos = flatOffsetToBlockPos(blocks, minFlat);
  const endPos = flatOffsetToBlockPos(blocks, maxFlat);

  if (startPos.blockIndex === endPos.blockIndex) {
    return blocks.map((block, idx) =>
      idx === startPos.blockIndex
        ? {
            ...block,
            spans: toggleSpanStyle(block.spans, startPos.localOffset, endPos.localOffset, style),
          }
        : block,
    );
  }

  const activeAcross = getActiveStylesAcrossBlocks(blocks, minFlat, maxFlat);
  const shouldRemove = activeAcross.has(style);

  return blocks.map((block, idx) => {
    if (idx < startPos.blockIndex || idx > endPos.blockIndex) return block;
    const chars = expandSpansToChars(block.spans);
    const from = idx === startPos.blockIndex ? startPos.localOffset : 0;
    const to = idx === endPos.blockIndex ? endPos.localOffset : chars.length;

    for (let c = from; c < to; c += 1) {
      const next = new Set(chars[c].styles);
      if (shouldRemove) next.delete(style);
      else next.add(style);
      chars[c].styles = normalizeStyles([...next]);
    }
    return { ...block, spans: collapseCharsToSpans(chars) };
  });
}

/**
 * Applies `nextType` (e.g., "h1", "body", "bullet_list") to every block touched by `[startFlat, endFlat]`.
 */
export function setBlockTypeAcrossRange(blocks = [], startFlat = 0, endFlat = startFlat, nextType) {
  if (!BLOCK_TYPE_SET.has(nextType) || blocks.length === 0) return blocks;
  const minFlat = Math.min(startFlat, endFlat);
  const maxFlat = Math.max(startFlat, endFlat);
  const startPos = flatOffsetToBlockPos(blocks, minFlat);
  const endPos = flatOffsetToBlockPos(blocks, maxFlat);

  return blocks.map((block, idx) =>
    idx >= startPos.blockIndex && idx <= endPos.blockIndex ? { ...block, type: nextType } : block,
  );
}

/**
 * Replaces a flat document range `[startFlat, endFlat]` with `insertedText` (which may contain `\n`),
 * preserving inline styles on untouched prefix/suffix text across merged blocks.
 * Returns `{ blocks, caretOffset }`.
 */
export function replaceRangeAcrossBlocks(
  blocks = [],
  startFlat = 0,
  endFlat = startFlat,
  insertedText = "",
  activeTypingStyles = null,
) {
  const safeBlocks = normalizeBlocks(blocks);
  const minFlat = Math.min(startFlat, endFlat);
  const maxFlat = Math.max(startFlat, endFlat);
  const startPos = flatOffsetToBlockPos(safeBlocks, minFlat);
  const endPos = flatOffsetToBlockPos(safeBlocks, maxFlat);

  const firstBlock = safeBlocks[startPos.blockIndex];
  const lastBlock = safeBlocks[endPos.blockIndex];
  const prefixChars = expandSpansToChars(firstBlock.spans).slice(0, startPos.localOffset);
  const suffixChars = expandSpansToChars(lastBlock.spans).slice(endPos.localOffset);

  let insertStyles;
  if (Array.isArray(activeTypingStyles)) {
    insertStyles = normalizeStyles(activeTypingStyles);
  } else if (prefixChars.length > 0) {
    insertStyles = [...prefixChars[prefixChars.length - 1].styles];
  } else if (suffixChars.length > 0) {
    insertStyles = [...suffixChars[0].styles];
  } else {
    insertStyles = [];
  }

  const lines = String(insertedText).replace(/\r\n/g, "\n").split("\n");
  const replacementBlocks = [];

  if (lines.length === 1) {
    const midChars = Array.from(lines[0], (ch) => ({ ch, styles: [...insertStyles] }));
    replacementBlocks.push({
      ...firstBlock,
      spans: collapseCharsToSpans([...prefixChars, ...midChars, ...suffixChars]),
    });
  } else {
    const firstMid = Array.from(lines[0], (ch) => ({ ch, styles: [...insertStyles] }));
    replacementBlocks.push({
      ...firstBlock,
      spans: collapseCharsToSpans([...prefixChars, ...firstMid]),
    });

    const isList =
      firstBlock.type === "bullet_list" ||
      firstBlock.type === "numbered_list" ||
      firstBlock.type === "alpha_list";
    const continuationType = isList ? firstBlock.type : "body";

    for (let i = 1; i < lines.length - 1; i += 1) {
      const lineChars = Array.from(lines[i], (ch) => ({ ch, styles: [...insertStyles] }));
      replacementBlocks.push({
        id: createBlockId(),
        type: continuationType,
        spans: collapseCharsToSpans(lineChars),
      });
    }

    const lastMid = Array.from(lines[lines.length - 1], (ch) => ({
      ch,
      styles: [...insertStyles],
    }));
    replacementBlocks.push({
      id: createBlockId(),
      type: continuationType,
      spans: collapseCharsToSpans([...lastMid, ...suffixChars]),
    });
  }

  const nextBlocks = [
    ...safeBlocks.slice(0, startPos.blockIndex),
    ...replacementBlocks,
    ...safeBlocks.slice(endPos.blockIndex + 1),
  ];

  const finalBlockIndex = startPos.blockIndex + lines.length - 1;
  const finalLocalOffset =
    lines.length === 1
      ? startPos.localOffset + lines[0].length
      : lines[lines.length - 1].length;

  return {
    blocks: nextBlocks,
    caretOffset: blockPosToFlatOffset(nextBlocks, finalBlockIndex, finalLocalOffset),
  };
}

/**
 * Prepares a note payload matching the exact Backend API Zod `updateNoteSchema`
 * and Android Moshi/Room contract.
 */
export function serializeNoteForApi({ title = "", blocks = [], updatedAt } = {}) {
  const safeTitle = typeof title === "string" ? title.slice(0, 200) : "";
  const safeBlocks = normalizeBlocks(blocks);
  const timestamp = updatedAt ?? new Date().toISOString();

  return {
    title: safeTitle,
    blocks: safeBlocks,
    updatedAt: timestamp,
  };
}
