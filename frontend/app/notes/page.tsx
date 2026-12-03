"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiFetch } from "@/lib/api";

type Note = {
  id: string;
  title: string;
  content: string;
  tags: string[];
};

type ApiNote = {
  id?: string;
  _id?: string;
  title?: string;
  content?: string;
  tags?: string[];
};

function normalizeNote(item: ApiNote): Note {
  return {
    id: String(item.id ?? item._id ?? ""),
    title: item.title ?? "",
    content: item.content ?? "",
    tags: Array.isArray(item.tags) ? item.tags : [],
  };
}

export default function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<ApiNote[]>("/api/notes/");
      setNotes(Array.isArray(data) ? data.map(normalizeNote) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load notes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadNotes();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadNotes]);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setContent("");
    setTags("");
  }

  function editNote(note: Note) {
    setEditingId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setTags(note.tags.join(", "));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;

    setSaving(true);
    setError("");

    const payload = {
      title: title.trim(),
      content,
      tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
    };

    try {
      if (editingId) {
        await apiFetch(`/api/notes/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/api/notes/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      resetForm();
      await loadNotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save note.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteNote(id: string) {
    if (!window.confirm("Delete this note permanently?")) return;

    setError("");
    try {
      await apiFetch<void>(`/api/notes/${id}`, { method: "DELETE" });
      if (editingId === id) resetForm();
      await loadNotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete note.");
    }
  }

  return (
    <main className="space-y-6 p-6 md:p-8">
      <div>
        <h1 className="text-3xl font-bold">My Notes</h1>
        <p className="mt-2 text-gray-500">Create, organize, edit and manage your notes.</p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-xl font-semibold">
          {editingId ? "Edit Note" : "Create a Note"}
        </h2>

        <form onSubmit={saveNote} className="space-y-4">
          <div>
            <label htmlFor="note-title" className="mb-1 block text-sm font-medium">Title</label>
            <input
              id="note-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              required
              placeholder="Enter note title"
              className="w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="note-content" className="mb-1 block text-sm font-medium">Content</label>
            <textarea
              id="note-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={5}
              placeholder="Write your note here..."
              className="w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="note-tags" className="mb-1 block text-sm font-medium">Tags</label>
            <input
              id="note-tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Study, Project, Important (comma separated)"
              className="w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button disabled={saving} type="submit" className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50">
              {saving ? "Saving..." : editingId ? "Update Note" : "Add Note"}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="rounded-lg border px-5 py-2.5 hover:bg-muted">
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Your Notes</h2>
          <span className="text-sm text-gray-500">{notes.length} notes</span>
        </div>

        {loading ? (
          <p className="text-gray-500">Loading notes...</p>
        ) : notes.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-gray-500">
            No notes yet. Create your first note above.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {notes.map((note) => (
              <article key={note.id} className="rounded-xl border bg-card p-5 shadow-sm">
                <h3 className="break-words text-lg font-semibold">{note.title}</h3>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-600">
                  {note.content || "No content added."}
                </p>

                {note.tags.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {note.tags.map((tag, index) => (
                      <span key={`${tag}-${index}`} className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-5 flex gap-3 border-t pt-4">
                  <button onClick={() => editNote(note)} className="text-sm font-medium text-blue-600 hover:underline">Edit</button>
                  <button onClick={() => void deleteNote(note.id)} className="text-sm font-medium text-red-600 hover:underline">Delete</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

