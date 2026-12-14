import { describe, expect, it } from "vitest";
import { extractNotePlainText, filterAndSortNotes } from "../src/utils/notePreview.js";

const SAMPLE_NOTES = [
  {
    id: "note-old",
    title: "Weekly Sync",
    updatedAt: "2026-12-10T09:00:00.000Z",
    blocks: [
      {
        id: "b1",
        type: "h1",
        spans: [{ text: "Sprint Review", styles: ["bold"] }],
      },
      {
        id: "b2",
        type: "paragraph",
        spans: [
          { text: "Remember to bring ", styles: [] },
          { text: "fried egg", styles: ["bold"] },
          { text: " sandwiches.", styles: [] },
        ],
      },
    ],
  },
  {
    id: "note-new",
    title: "Shopping List",
    updatedAt: "2026-12-12T15:30:00.000Z",
    blocks: [
      {
        id: "b3",
        type: "bullet_list",
        spans: [{ text: "Matcha green tea", styles: [] }],
      },
    ],
  },
];

describe("extractNotePlainText", () => {
  it("concatenates multi-span blocks into a single clean preview string", () => {
    expect(extractNotePlainText(SAMPLE_NOTES[0].blocks)).toBe(
      "Sprint Review Remember to bring fried egg sandwiches."
    );
  });

  it("skips blank blocks and handles missing blocks gracefully", () => {
    expect(
      extractNotePlainText([
        { id: "empty", type: "paragraph", spans: [{ text: "   " }] },
        { id: "ok", type: "paragraph", spans: [{ text: "Hello" }] },
      ])
    ).toBe("Hello");
    expect(extractNotePlainText(undefined)).toBe("");
  });
});

describe("filterAndSortNotes", () => {
  it("sorts notes by latest updatedAt by default and supports oldest order", () => {
    expect(filterAndSortNotes(SAMPLE_NOTES, "", "latest").map((n) => n.id)).toEqual([
      "note-new",
      "note-old",
    ]);
    expect(filterAndSortNotes(SAMPLE_NOTES, "", "oldest").map((n) => n.id)).toEqual([
      "note-old",
      "note-new",
    ]);
  });

  it("matches case-insensitively across both note title and structured block text", () => {
    expect(filterAndSortNotes(SAMPLE_NOTES, "SHOPPING").map((n) => n.id)).toEqual(["note-new"]);
    expect(filterAndSortNotes(SAMPLE_NOTES, "FRIED EGG").map((n) => n.id)).toEqual(["note-old"]);
    expect(filterAndSortNotes(SAMPLE_NOTES, "nonexistent")).toEqual([]);
  });
});
