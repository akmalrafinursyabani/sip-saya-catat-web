/**
 * Extracts a clean plain-text preview snippet from structured JSON blocks.
 */
export function extractNotePlainText(blocks = []) {
  return blocks
    .map((block) => (block.spans || []).map((span) => span.text || "").join(""))
    .filter((line) => line.trim().length > 0)
    .join(" ");
}

/**
 * Filters notes by title or body text (case-insensitive) and sorts by `updatedAt`.
 */
export function filterAndSortNotes(notes = [], searchQuery = "", sortOrder = "latest") {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = normalizedQuery
    ? notes.filter((note) => {
        const title = (note.title || "").toLowerCase();
        const body = extractNotePlainText(note.blocks).toLowerCase();
        return title.includes(normalizedQuery) || body.includes(normalizedQuery);
      })
    : [...notes];

  return filtered.sort((a, b) => {
    const timeA = Date.parse(a.updatedAt) || 0;
    const timeB = Date.parse(b.updatedAt) || 0;
    return sortOrder === "oldest" ? timeA - timeB : timeB - timeA;
  });
}
