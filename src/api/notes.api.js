import { apiRequest } from "./client.js";

export function fetchNotes() {
  return apiRequest("/notes", {
    method: "GET",
    context: "notes",
  });
}

export function createNote({ title = "", blocks }) {
  const defaultBlocks = blocks?.length
    ? blocks
    : [{ id: `blk_${Date.now()}`, type: "body", spans: [{ text: "", styles: [] }] }];
  return apiRequest("/notes", {
    method: "POST",
    body: { title, blocks: defaultBlocks },
    context: "notes",
  });
}

export function updateNoteById(noteId, { title, blocks, updatedAt }) {
  return apiRequest(`/notes/${encodeURIComponent(noteId)}`, {
    method: "PUT",
    body: { title, blocks, updatedAt },
    context: "notes",
  });
}

export function deleteNoteById(noteId) {
  return apiRequest(`/notes/${encodeURIComponent(noteId)}`, {
    method: "DELETE",
    context: "notes",
  });
}
