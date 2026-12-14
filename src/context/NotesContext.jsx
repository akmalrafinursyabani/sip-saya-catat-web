import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createNote, deleteNoteById, fetchNotes, updateNoteById } from "../api/notes.api.js";
import { serializeNoteForApi } from "../utils/blockHelpers.js";
import { filterAndSortNotes } from "../utils/notePreview.js";
import { useAuth } from "./AuthContext.jsx";
import { useLocale } from "./LocaleContext.jsx";

const NotesContext = createContext(null);

export function NotesProvider({ children }) {
  const { user, signOut, showToast } = useAuth();
  const { t } = useLocale();

  const [notes, setNotes] = useState([]);
  const [selectedNoteId, setSelectedNoteId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState("latest");
  const [isLoading, setIsLoading] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState(null);

  const refreshNotes = useCallback(
    async ({ announce = false } = {}) => {
      if (!user) return;
      setIsLoading(true);
      setError(null);
      try {
        const data = await fetchNotes();
        const incoming = data.notes ?? [];
        setNotes(incoming);
        setSelectedNoteId((current) => {
          if (current && incoming.some((n) => n.id === current)) return current;
          return incoming[0]?.id ?? null;
        });
        if (announce) {
          showToast(t("notesLoadedStatus"));
        }
      } catch (err) {
        if (err.kind === "SESSION_EXPIRED") {
          signOut(err);
          return;
        }
        setError(err);
      } finally {
        setIsLoading(false);
      }
    },
    [user, signOut, showToast, t],
  );

  useEffect(() => {
    if (!user) {
      setNotes([]);
      setSelectedNoteId(null);
      setSearchQuery("");
      setError(null);
      return;
    }
    refreshNotes();
  }, [user, refreshNotes]);

  const createNewNote = useCallback(async () => {
    if (!user || isMutating) return null;
    setIsMutating(true);
    setError(null);
    try {
      const data = await createNote({ title: "" });
      const created = data.note;
      setNotes((prev) => [created, ...prev]);
      setSelectedNoteId(created.id);
      showToast(t("noteCreatedToast"));
      return created;
    } catch (err) {
      if (err.kind === "SESSION_EXPIRED") {
        signOut(err);
        return null;
      }
      setError(err);
      return null;
    } finally {
      setIsMutating(false);
    }
  }, [user, isMutating, signOut, showToast, t]);

  const updateNoteLocal = useCallback((noteId, { title, blocks }) => {
    const updatedAt = new Date().toISOString();
    setNotes((prev) =>
      prev.map((note) => (note.id === noteId ? { ...note, title, blocks, updatedAt } : note)),
    );
  }, []);

  const saveNote = useCallback(
    async (noteId, { title, blocks }) => {
      if (!user) return null;
      const payload = serializeNoteForApi({ title, blocks });
      try {
        const data = await updateNoteById(noteId, payload);
        const saved = data.note;
        setNotes((prev) =>
          prev.map((note) => {
            if (note.id !== noteId) return note;
            // Preserve newer local edits if the user kept typing while the request was in flight
            const localMs = Date.parse(note.updatedAt) || 0;
            const savedMs = Date.parse(saved.updatedAt) || 0;
            return localMs > savedMs ? note : saved;
          }),
        );
        return saved;
      } catch (err) {
        if (err.kind === "SESSION_EXPIRED") {
          signOut(err);
          return null;
        }
        throw err;
      }
    },
    [user, signOut],
  );

  const removeNote = useCallback(
    async (noteId) => {
      if (!user || isMutating) return false;
      setIsMutating(true);
      setError(null);
      try {
        await deleteNoteById(noteId);
        setNotes((prev) => {
          const remaining = prev.filter((n) => n.id !== noteId);
          setSelectedNoteId((current) => (current === noteId ? remaining[0]?.id ?? null : current));
          return remaining;
        });
        showToast(t("noteDeletedToast"));
        return true;
      } catch (err) {
        if (err.kind === "SESSION_EXPIRED") {
          signOut(err);
          return false;
        }
        setError(err);
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [user, isMutating, signOut, showToast, t],
  );

  const visibleNotes = useMemo(
    () => filterAndSortNotes(notes, searchQuery, sortOrder),
    [notes, searchQuery, sortOrder],
  );

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId],
  );

  const value = useMemo(
    () => ({
      notes,
      visibleNotes,
      selectedNote,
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
      updateNoteLocal,
      saveNote,
      removeNote,
    }),
    [
      notes,
      visibleNotes,
      selectedNote,
      selectedNoteId,
      searchQuery,
      sortOrder,
      isLoading,
      isMutating,
      error,
      refreshNotes,
      createNewNote,
      updateNoteLocal,
      saveNote,
      removeNote,
    ],
  );

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>;
}

export function useNotes() {
  const ctx = useContext(NotesContext);
  if (!ctx) throw new Error("useNotes must be used inside NotesProvider");
  return ctx;
}
