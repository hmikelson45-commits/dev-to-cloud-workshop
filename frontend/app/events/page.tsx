"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiFetch } from "@/lib/api";

type CalendarEvent = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string;
  location: string;
};

type ApiEvent = {
  id?: string;
  _id?: string;
  title?: string;
  description?: string | null;
  starts_at?: string;
  ends_at?: string | null;
  location?: string | null;
};

function normalizeEvent(item: ApiEvent): CalendarEvent {
  return {
    id: String(item.id ?? item._id ?? ""),
    title: item.title ?? "",
    description: item.description ?? "",
    starts_at: item.starts_at ?? "",
    ends_at: item.ends_at ?? "",
    location: item.location ?? "",
  };
}

function toLocalInput(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

export default function EventsPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [location, setLocation] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<ApiEvent[]>("/api/events/");
      const normalized = Array.isArray(data) ? data.map(normalizeEvent) : [];
      normalized.sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
      setEvents(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadEvents();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadEvents]);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setStartsAt("");
    setEndsAt("");
    setLocation("");
  }

  function editEvent(item: CalendarEvent) {
    setEditingId(item.id);
    setTitle(item.title);
    setDescription(item.description);
    setStartsAt(toLocalInput(item.starts_at));
    setEndsAt(toLocalInput(item.ends_at));
    setLocation(item.location);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !startsAt) return;

    const startDate = new Date(startsAt);
    const endDate = endsAt ? new Date(endsAt) : null;

    if (endDate && endDate < startDate) {
      setError("The event end time must be after its start time.");
      return;
    }

    setSaving(true);
    setError("");

    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      starts_at: startDate.toISOString(),
      ends_at: endDate ? endDate.toISOString() : null,
      location: location.trim() || null,
    };

    try {
      if (editingId) {
        await apiFetch(`/api/events/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/api/events/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      resetForm();
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save event.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(id: string) {
    if (!window.confirm("Delete this event permanently?")) return;

    setError("");
    try {
      await apiFetch<void>(`/api/events/${id}`, { method: "DELETE" });
      if (editingId === id) resetForm();
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete event.");
    }
  }

  return (
    <main className="space-y-6 p-6 md:p-8">
      <div>
        <h1 className="text-3xl font-bold">Calendar & Events</h1>
        <p className="mt-2 text-gray-500">Plan deadlines, meetings and important activities.</p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-xl font-semibold">{editingId ? "Edit Event" : "Add an Event"}</h2>

        <form onSubmit={saveEvent} className="space-y-4">
          <div>
            <label htmlFor="event-title" className="mb-1 block text-sm font-medium">Event title</label>
            <input id="event-title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} placeholder="Enter event title" className="w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500" />
          </div>

          <div>
            <label htmlFor="event-description" className="mb-1 block text-sm font-medium">Description</label>
            <textarea id="event-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Add event details..." className="w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500" />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="event-start" className="mb-1 block text-sm font-medium">Start date and time</label>
              <input id="event-start" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required className="w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label htmlFor="event-end" className="mb-1 block text-sm font-medium">End date and time (optional)</label>
              <input id="event-end" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} min={startsAt || undefined} className="w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>

          <div>
            <label htmlFor="event-location" className="mb-1 block text-sm font-medium">Location (optional)</label>
            <input id="event-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Enter location or meeting link" className="w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500" />
          </div>

          <div className="flex flex-wrap gap-3">
            <button disabled={saving} type="submit" className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50">
              {saving ? "Saving..." : editingId ? "Update Event" : "Add Event"}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="rounded-lg border px-5 py-2.5 hover:bg-muted">Cancel</button>
            )}
          </div>
        </form>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Your Events</h2>
          <span className="text-sm text-gray-500">{events.length} events</span>
        </div>

        {loading ? (
          <p className="text-gray-500">Loading events...</p>
        ) : events.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-gray-500">
            No events yet. Add your first event above.
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((item) => (
              <article key={item.id} className="rounded-xl border bg-card p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm font-medium text-blue-700">{formatDate(item.starts_at)}</p>
                    {item.ends_at && <p className="mt-1 text-sm text-gray-500">Until {formatDate(item.ends_at)}</p>}
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700">Calendar event</span>
                </div>

                {item.description && <p className="mt-3 whitespace-pre-wrap text-sm text-gray-600">{item.description}</p>}
                {item.location && <p className="mt-3 text-sm text-gray-500">Location: {item.location}</p>}

                <div className="mt-4 flex gap-3 border-t pt-4">
                  <button onClick={() => editEvent(item)} className="text-sm font-medium text-blue-600 hover:underline">Edit</button>
                  <button onClick={() => void deleteEvent(item.id)} className="text-sm font-medium text-red-600 hover:underline">Delete</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

