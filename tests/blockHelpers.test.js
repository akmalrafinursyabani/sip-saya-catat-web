import { describe, expect, it } from "vitest";
import {
  BLOCK_TYPES,
  INLINE_STYLES,
  applyTextDiffToSpans,
  blockPosToFlatOffset,
  blocksToFlatText,
  computeListPrefixes,
  detectListShortcut,
  flatOffsetToBlockPos,
  getActiveStylesAcrossBlocks,
  getActiveStylesAtRange,
  getBlockPlainText,
  handleBackspaceAtBlockStart,
  normalizeBlocks,
  normalizeSpans,
  replaceRangeAcrossBlocks,
  serializeNoteForApi,
  setBlockTypeAcrossRange,
  splitBlockAtOffset,
  toggleSpanStyle,
  toggleStyleAcrossBlocks,
} from "../src/utils/blockHelpers.js";

describe("normalizeSpans & normalizeBlocks", () => {
  it("merges adjacent spans with identical styles and deduplicates style arrays", () => {
    const result = normalizeSpans([
      { text: "Hello ", styles: ["italic", "bold", "bold"] },
      { text: "world", styles: ["bold", "italic"] },
      { text: "!", styles: [] },
    ]);

    expect(result).toEqual([
      { text: "Hello world", styles: ["bold", "italic"] },
      { text: "!", styles: [] },
    ]);
  });

  it("always keeps at least one empty span and valid block type for API contract compliance", () => {
    const normalized = normalizeBlocks([
      { id: "", type: "unknown_type", spans: [] },
    ]);

    expect(normalized).toHaveLength(1);
    expect(normalized[0].id.length).toBeGreaterThan(0);
    expect(normalized[0].type).toBe("body");
    expect(normalized[0].spans).toEqual([{ text: "", styles: [] }]);
  });
});

describe("toggleSpanStyle & getActiveStylesAtRange", () => {
  it("toggles bold, italic, and underline on partial word selections and toggles back off", () => {
    const initial = [{ text: "Bring fried egg sandwiches", styles: [] }];

    const bolded = toggleSpanStyle(initial, 6, 15, "bold");
    expect(bolded).toEqual([
      { text: "Bring ", styles: [] },
      { text: "fried egg", styles: ["bold"] },
      { text: " sandwiches", styles: [] },
    ]);

    expect([...getActiveStylesAtRange(bolded, 6, 15)]).toEqual(["bold"]);
    expect([...getActiveStylesAtRange(bolded, 0, 15)]).toEqual([]);

    const boldItalic = toggleSpanStyle(bolded, 6, 11, "italic");
    expect(boldItalic).toEqual([
      { text: "Bring ", styles: [] },
      { text: "fried", styles: ["bold", "italic"] },
      { text: " egg", styles: ["bold"] },
      { text: " sandwiches", styles: [] },
    ]);

    const unbolded = toggleSpanStyle(bolded, 6, 15, "bold");
    expect(unbolded).toEqual([{ text: "Bring fried egg sandwiches", styles: [] }]);
  });

  it("reports inherited inline styles for a collapsed caret position", () => {
    const spans = [
      { text: "Note: ", styles: [] },
      { text: "urgent", styles: ["bold", "underline"] },
    ];
    expect([...getActiveStylesAtRange(spans, 10, 10)]).toEqual(["bold", "underline"]);
    expect([...getActiveStylesAtRange(spans, 3, 3)]).toEqual([]);
  });
});

describe("applyTextDiffToSpans", () => {
  it("preserves untouched rich styles when inserting or deleting text elsewhere in the block", () => {
    const spans = [
      { text: "Buy ", styles: [] },
      { text: "matcha", styles: ["bold"] },
      { text: " today", styles: [] },
    ];

    const inserted = applyTextDiffToSpans(spans, "Buy iced matcha today", ["italic"]);
    expect(inserted).toEqual([
      { text: "Buy ", styles: [] },
      { text: "iced ", styles: ["italic"] },
      { text: "matcha", styles: ["bold"] },
      { text: " today", styles: [] },
    ]);

    const deleted = applyTextDiffToSpans(inserted, "Buy iced matcha");
    expect(deleted).toEqual([
      { text: "Buy ", styles: [] },
      { text: "iced ", styles: ["italic"] },
      { text: "matcha", styles: ["bold"] },
    ]);
  });
});

describe("detectListShortcut, splitBlockAtOffset & handleBackspaceAtBlockStart", () => {
  it("converts '- ', '1. ', and 'a. ' prefixes into list block types", () => {
    const bullet = detectListShortcut({
      id: "b1",
      type: "body",
      spans: [{ text: "- Eggs", styles: [] }],
    });
    expect(bullet.matched).toBe(true);
    expect(bullet.block.type).toBe("bullet_list");
    expect(getBlockPlainText(bullet.block)).toBe("Eggs");

    const numbered = detectListShortcut({
      id: "b2",
      type: "body",
      spans: [{ text: "1. First step", styles: [] }],
    });
    expect(numbered.matched).toBe(true);
    expect(numbered.block.type).toBe("numbered_list");
    expect(getBlockPlainText(numbered.block)).toBe("First step");

    const alpha = detectListShortcut({
      id: "b3",
      type: "body",
      spans: [{ text: "a. Option A", styles: [] }],
    });
    expect(alpha.matched).toBe(true);
    expect(alpha.block.type).toBe("alpha_list");
    expect(getBlockPlainText(alpha.block)).toBe("Option A");
  });

  it("splits headings into body, continues non-empty lists, and exits empty lists on Enter", () => {
    const h1Split = splitBlockAtOffset(
      { id: "h1", type: "h1", spans: [{ text: "AgendaNotes", styles: [] }] },
      6,
    );
    expect(h1Split.exitedList).toBe(false);
    expect(h1Split.beforeBlock.type).toBe("h1");
    expect(getBlockPlainText(h1Split.beforeBlock)).toBe("Agenda");
    expect(h1Split.afterBlock.type).toBe("body");
    expect(getBlockPlainText(h1Split.afterBlock)).toBe("Notes");

    const emptyListExit = splitBlockAtOffset(
      { id: "l1", type: "bullet_list", spans: [{ text: "", styles: [] }] },
      0,
    );
    expect(emptyListExit.exitedList).toBe(true);
    expect(emptyListExit.beforeBlock.type).toBe("body");
  });

  it("converts formatted blocks to body first on Backspace at start, then merges with previous block", () => {
    const prev = { id: "p1", type: "body", spans: [{ text: "Hello ", styles: [] }] };
    const listCurr = { id: "p2", type: "bullet_list", spans: [{ text: "world", styles: ["bold"] }] };

    const first = handleBackspaceAtBlockStart(prev, listCurr);
    expect(first.action).toBe("convert_to_body");
    expect(first.updatedBlock.type).toBe("body");

    const second = handleBackspaceAtBlockStart(prev, first.updatedBlock);
    expect(second.action).toBe("merge");
    expect(second.caretOffset).toBe(6);
    expect(second.mergedBlock.spans).toEqual([
      { text: "Hello ", styles: [] },
      { text: "world", styles: ["bold"] },
    ]);
  });

  it("computes consecutive numbered and alphabetical list prefixes accurately", () => {
    const prefixes = computeListPrefixes([
      { id: "1", type: "numbered_list", spans: [{ text: "One", styles: [] }] },
      { id: "2", type: "numbered_list", spans: [{ text: "Two", styles: [] }] },
      { id: "3", type: "body", spans: [{ text: "Break", styles: [] }] },
      { id: "4", type: "numbered_list", spans: [{ text: "Restart", styles: [] }] },
      { id: "5", type: "alpha_list", spans: [{ text: "A", styles: [] }] },
      { id: "6", type: "alpha_list", spans: [{ text: "B", styles: [] }] },
    ]);

    expect(prefixes).toEqual(["1.", "2.", null, "1.", "a.", "b."]);
  });
});

describe("Android <-> Web JSON schema round-trip compatibility", () => {
  it("preserves every Android block type and inline style after Web edits and serialization", () => {
    const androidSyncedNote = {
      id: "550e8400-e29b-41d4-a716-446655440000",
      title: "Sprint 2 Sync Test",
      blocks: [
        { id: "blk_1", type: "h1", spans: [{ text: "Meeting Notes", styles: [] }] },
        { id: "blk_2", type: "h2", spans: [{ text: "Highlights", styles: ["italic"] }] },
        { id: "blk_3", type: "h3", spans: [{ text: "Action Items", styles: [] }] },
        {
          id: "blk_4",
          type: "body",
          spans: [
            { text: "Ship ", styles: [] },
            { text: "offline sync", styles: ["bold", "underline"] },
          ],
        },
        { id: "blk_5", type: "bullet_list", spans: [{ text: "Android Room", styles: [] }] },
        { id: "blk_6", type: "numbered_list", spans: [{ text: "Web Editor", styles: [] }] },
        { id: "blk_7", type: "alpha_list", spans: [{ text: "API LWW", styles: [] }] },
      ],
    };

    // Simulate a Web edit: bold "Meeting" in block 0 + append text in block 3
    const editedBlocks = androidSyncedNote.blocks.map((block) => {
      if (block.id === "blk_1") {
        return { ...block, spans: toggleSpanStyle(block.spans, 0, 7, "bold") };
      }
      if (block.id === "blk_4") {
        return {
          ...block,
          spans: applyTextDiffToSpans(block.spans, "Ship offline sync cleanly", []),
        };
      }
      return block;
    });

    const payload = serializeNoteForApi({
      title: androidSyncedNote.title,
      blocks: editedBlocks,
    });

    expect(payload.title).toBe("Sprint 2 Sync Test");
    expect(payload.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(payload.blocks).toHaveLength(7);

    // Every block must strictly satisfy API Zod schema & Android Moshi DTO constraints
    for (const block of payload.blocks) {
      expect(typeof block.id).toBe("string");
      expect(block.id.length).toBeGreaterThanOrEqual(1);
      expect(block.id.length).toBeLessThanOrEqual(64);
      expect(BLOCK_TYPES).toContain(block.type);
      expect(block.spans.length).toBeGreaterThanOrEqual(1);
      for (const span of block.spans) {
        expect(typeof span.text).toBe("string");
        expect(new Set(span.styles).size).toBe(span.styles.length);
        for (const style of span.styles) {
          expect(INLINE_STYLES).toContain(style);
        }
      }
    }

    expect(payload.blocks[0].spans).toEqual([
      { text: "Meeting", styles: ["bold"] },
      { text: " Notes", styles: [] },
    ]);
    expect(payload.blocks[3].spans).toEqual([
      { text: "Ship ", styles: [] },
      { text: "offline sync", styles: ["bold", "underline"] },
      { text: " cleanly", styles: [] },
    ]);
  });
});

describe("Multi-block document selection, styling, deletion & paste", () => {
  const sampleDoc = [
    { id: "b1", type: "body", spans: [{ text: "First line", styles: [] }] },
    { id: "b2", type: "body", spans: [{ text: "Second line", styles: ["italic"] }] },
    { id: "b3", type: "body", spans: [{ text: "Third line", styles: [] }] },
  ];

  it("maps flat document offsets accurately across block boundaries", () => {
    expect(blocksToFlatText(sampleDoc)).toBe("First line\nSecond line\nThird line");
    expect(flatOffsetToBlockPos(sampleDoc, 0)).toEqual({ blockIndex: 0, localOffset: 0 });
    expect(flatOffsetToBlockPos(sampleDoc, 11)).toEqual({ blockIndex: 1, localOffset: 0 });
    expect(blockPosToFlatOffset(sampleDoc, 2, 5)).toBe(28);
  });

  it("toggles inline styles and block types across multi-block Shift+Arrow / mouse selections", () => {
    // Highlight from "line" in block 0 (offset 6) through "Second" in block 1 (offset 17)
    const bolded = toggleStyleAcrossBlocks(sampleDoc, 6, 17, "bold");
    expect(bolded[0].spans).toEqual([
      { text: "First ", styles: [] },
      { text: "line", styles: ["bold"] },
    ]);
    expect(bolded[1].spans).toEqual([
      { text: "Second", styles: ["bold", "italic"] },
      { text: " line", styles: ["italic"] },
    ]);
    expect([...getActiveStylesAcrossBlocks(bolded, 6, 17)]).toEqual(["bold"]);

    // Toggling again removes bold cleanly across both blocks while preserving italic
    const unbolded = toggleStyleAcrossBlocks(bolded, 6, 17, "bold");
    expect(unbolded[0].spans).toEqual([{ text: "First line", styles: [] }]);
    expect(unbolded[1].spans).toEqual([{ text: "Second line", styles: ["italic"] }]);

    // Converting blocks 0..2 into a bullet list updates every block in range
    const bulleted = setBlockTypeAcrossRange(sampleDoc, 0, 30, "bullet_list");
    expect(bulleted.map((b) => b.type)).toEqual(["bullet_list", "bullet_list", "bullet_list"]);
  });

  it("deletes across multiple blocks and supports multi-line paste while preserving untouched styles", () => {
    // Delete from offset 6 ("line\nSecond line\nThird ") through offset 29, keeping "First " + "line"
    const deleted = replaceRangeAcrossBlocks(sampleDoc, 6, 29, "");
    expect(deleted.blocks).toHaveLength(1);
    expect(getBlockPlainText(deleted.blocks[0])).toBe("First line");
    expect(deleted.caretOffset).toBe(6);

    // Multi-line paste inserts clean blocks and places caret at the end of pasted text
    const pasted = replaceRangeAcrossBlocks(
      [{ id: "b1", type: "body", spans: [{ text: "Start End", styles: [] }] }],
      6,
      6,
      "Alpha\nBeta\n",
      ["bold"],
    );
    expect(pasted.blocks).toHaveLength(3);
    expect(pasted.blocks[0].spans).toEqual([
      { text: "Start ", styles: [] },
      { text: "Alpha", styles: ["bold"] },
    ]);
    expect(pasted.blocks[1].spans).toEqual([{ text: "Beta", styles: ["bold"] }]);
    expect(pasted.blocks[2].spans).toEqual([{ text: "End", styles: [] }]);
  });
});
