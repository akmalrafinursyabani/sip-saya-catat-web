import { describe, expect, it } from "vitest";
import { formatNoteDate } from "../src/utils/formatDate.js";

describe("formatNoteDate", () => {
  it("formats ISO dates in English as 'Month, D YYYY'", () => {
    expect(formatNoteDate("2026-12-12T12:00:00.000Z", "en")).toBe("December, 12 2026");
    expect(formatNoteDate("2026-01-05T12:00:00.000Z", "en")).toBe("January, 5 2026");
  });

  it("formats ISO dates in Bahasa Indonesia as 'D Bulan YYYY'", () => {
    expect(formatNoteDate("2026-12-12T12:00:00.000Z", "id")).toBe("12 Desember 2026");
    expect(formatNoteDate("2026-08-17T12:00:00.000Z", "in")).toBe("17 Agustus 2026");
  });

  it("handles empty or invalid values safely", () => {
    expect(formatNoteDate("", "en")).toBe("");
    expect(formatNoteDate(null, "id")).toBe("");
    expect(formatNoteDate("not-a-date", "en")).toBe("not-a-date");
  });
});
