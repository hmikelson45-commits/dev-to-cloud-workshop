"use client";

import { useEffect, useState } from "react";
import { useTheme } from "@/components/theme-provider";
import { apiFetch } from "@/lib/api";

type Theme = "light" | "dark" | "system";
type Priority = "low" | "medium" | "high";

type Preferences = {
  theme: Theme;
  compact_mode: boolean;
  default_task_priority: Priority;
  daily_digest_enabled: boolean;
};

const DEFAULT_PREFERENCES: Preferences = {
  theme: "light",
  compact_mode: false,
  default_task_priority: "medium",
  daily_digest_enabled: false,
};

function normalizePreferences(data: Partial<Preferences> | null): Preferences {
  const value = data ?? {};
  return {
    theme: value.theme === "dark" || value.theme === "system" ? value.theme : "light",
    compact_mode: typeof value.compact_mode === "boolean" ? value.compact_mode : false,
    default_task_priority:
      value.default_task_priority === "low" || value.default_task_priority === "high"
        ? value.default_task_priority
        : "medium",
    daily_digest_enabled:
      typeof value.daily_digest_enabled === "boolean" ? value.daily_digest_enabled : false,
  };
}

export default function SettingsPage() {
  const { setTheme } = useTheme();
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPreferences() {
      setLoading(true);
      setError("");
      try {
        const data = await apiFetch<Partial<Preferences>>("/api/preferences/");
        if (active) {
          const normalized = normalizePreferences(data);
          setPreferences(normalized);
          setTheme(normalized.theme);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load settings.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPreferences();
    return () => {
      active = false;
    };
  }, [setTheme]);

  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setPreferences((current) => ({ ...current, [key]: value }));
    setSuccess("");
  }

  async function savePreferences() {
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const saved = await apiFetch<Partial<Preferences>>("/api/preferences/", {
        method: "PATCH",
        body: JSON.stringify(preferences),
      });
      const normalized = normalizePreferences({ ...preferences, ...saved });
      setPreferences(normalized);
      setTheme(normalized.theme);
      setSuccess("Your preferences have been saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="space-y-6 p-6 md:p-8">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="mt-2 text-gray-500">Manage your account and workspace preferences.</p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {loading ? (
        <p className="text-gray-500">Loading your preferences...</p>
      ) : (
        <div className="max-w-2xl space-y-5">
          <section className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
            <div>
              <h2 className="text-xl font-semibold">Appearance</h2>
              <p className="mt-1 text-sm text-gray-500">Choose your preferred workspace theme.</p>
            </div>

            <div>
              <label htmlFor="theme" className="mb-1 block text-sm font-medium">Theme</label>
              <select id="theme" value={preferences.theme} onChange={(e) => update("theme", e.target.value as Theme)} className="w-full rounded-lg border p-3">
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System default</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border p-4">
              <span>
                <span className="block font-medium">Compact mode</span>
                <span className="text-sm text-gray-500">Save space in workspace layouts.</span>
              </span>
              <input type="checkbox" checked={preferences.compact_mode} onChange={(e) => update("compact_mode", e.target.checked)} className="h-5 w-5 accent-blue-600" />
            </label>
          </section>

          <section className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
            <div>
              <h2 className="text-xl font-semibold">Task Preferences</h2>
              <p className="mt-1 text-sm text-gray-500">Choose the default priority for new tasks.</p>
            </div>

            <div>
              <label htmlFor="priority" className="mb-1 block text-sm font-medium">Default task priority</label>
              <select id="priority" value={preferences.default_task_priority} onChange={(e) => update("default_task_priority", e.target.value as Priority)} className="w-full rounded-lg border p-3">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </section>

          <section className="rounded-xl border bg-card p-5 shadow-sm">
            <label className="flex cursor-pointer items-center justify-between gap-4">
              <span>
                <span className="block font-medium">Daily digest</span>
                <span className="text-sm text-gray-500">Save your preference for daily workspace summaries.</span>
              </span>
              <input type="checkbox" checked={preferences.daily_digest_enabled} onChange={(e) => update("daily_digest_enabled", e.target.checked)} className="h-5 w-5 accent-blue-600" />
            </label>
          </section>

          <button onClick={() => void savePreferences()} disabled={saving} className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50">
            {saving ? "Saving..." : "Save Preferences"}
          </button>
        </div>
      )}
    </main>
  );
}



