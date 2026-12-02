"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Task } from "@/types/workspace";

type ApiTask = Omit<Task, "id"> & {
  _id?: string;
  id?: string;
};

function normalizeTask(task: ApiTask): Task {
  const id = task.id ?? task._id;

  if (!id) {
    throw new Error("The server returned a task without an ID.");
  }

  return { ...task, id };
}

function formatTaskDate(task: Task): string {
  if (task.due_date) {
    const date = new Date(`${task.due_date}T00:00:00`);

    if (!Number.isNaN(date.getTime())) {
      return `Due ${new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
      }).format(date)}`;
    }
  }

  if (task.created_at) {
    const date = new Date(task.created_at);

    if (!Number.isNaN(date.getTime())) {
      return `Created ${new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
      }).format(date)}`;
    }
  }

  return "No date available";
}

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [notesCount, setNotesCount] = useState<number | null>(null);
  const [documentsCount, setDocumentsCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    async function loadTasks() {
      try {
        setApiError("");

        const response = await apiFetch<ApiTask[]>("/api/tasks/");

        if (active) {
          setTasks(response.map(normalizeTask));
        }
      } catch (error) {
        if (active) {
          setApiError(
            error instanceof Error
              ? error.message
              : "Could not load your tasks.",
          );
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadTasks();

    return () => {
      active = false;
    };
  }, []);


  // DYNAMIC_QUICK_ACCESS_CARDS
  useEffect(() => {
    let active = true;

    async function loadQuickAccessCounts() {
      const [notesResult, documentsResult] = await Promise.allSettled([
        apiFetch<unknown[]>("/api/notes/"),
        apiFetch<unknown[]>("/api/documents"),
      ]);

      if (!active) return;

      if (notesResult.status === "fulfilled") {
        setNotesCount(notesResult.value.length);
      }

      if (documentsResult.status === "fulfilled") {
        setDocumentsCount(documentsResult.value.length);
      }
    }

    void loadQuickAccessCounts();

    return () => {
      active = false;
    };
  }, []);
  const counts = useMemo(() => {
    const completed = tasks.filter(
      (task) => task.status === "done",
    ).length;

    return {
      total: tasks.length,
      completed,
      pending: tasks.length - completed,
    };
  }, [tasks]);

  const recentTasks = useMemo(() => {
    return [...tasks]
      .sort((a, b) => {
        return (
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
        );
      })
      .slice(0, 5);
  }, [tasks]);

  const events = [
    { title: "Computer Networks Lab", date: "Today", time: "2:00 PM â€“ 4:00 PM" },
    { title: "AI Assignment Submission", date: "Tomorrow", time: "11:59 PM" },
    { title: "Project Review", date: "Friday", time: "10:30 AM" },
  ];

  return (
    <div className="space-y-6 p-6 md:p-8">
      {/* Welcome */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-gray-500">Personal Workspace</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
            Welcome back!
          </h1>
          <p className="mt-2 text-gray-500">
            Organize your work and make today productive.
          </p>
        </div>

        <Link
          href="/tasks"
          className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus size={18} />
          Create New Task
        </Link>
      </section>

      {/* Dynamic Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Total Tasks</span>
            <Target className="text-blue-600" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {isLoading ? "..." : counts.total}
          </p>
          <p className="mt-2 text-sm text-gray-500">
            Tasks in your workspace
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Completed</span>
            <CheckCircle2 className="text-green-600" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {isLoading ? "..." : counts.completed}
          </p>
          <p className="mt-2 text-sm text-gray-500">Tasks finished</p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Pending</span>
            <Clock3 className="text-orange-500" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {isLoading ? "..." : counts.pending}
          </p>
          <p className="mt-2 text-sm text-gray-500">Tasks to complete</p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Upcoming Events</span>
            <CalendarDays className="text-purple-600" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">
            {events.length}
          </p>
          <p className="mt-2 text-sm text-gray-500">Scheduled events</p>
        </div>
      </section>

      {/* Main content */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Dynamic Tasks */}
        <div className="rounded-2xl border border-gray-200 bg-card p-6 shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">My Tasks</h2>
              <p className="mt-1 text-sm text-gray-500">
                Stay on top of your work
              </p>
            </div>
            <ArrowUpRight className="text-gray-400" size={20} />
          </div>

          {apiError && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {apiError}
            </div>
          )}

          {isLoading ? (
            <p className="mt-5 py-6 text-center text-sm text-gray-500">
              Loading your tasks...
            </p>
          ) : recentTasks.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-gray-200 p-8 text-center">
              <CheckCircle2 className="mx-auto text-gray-300" size={28} />
              <p className="mt-3 font-medium text-gray-700">
                No tasks yet
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Create your first task to see it on your dashboard.
              </p>
              <Link
                href="/tasks"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus size={16} />
                Add your first task
              </Link>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {recentTasks.map((task) => {
                const isCompleted = task.status === "done";

                return (
                  <div
                    key={task.id}
                    className="flex items-start gap-3 rounded-xl border border-gray-100 p-4"
                  >
                    <CheckCircle2
                      size={20}
                      className={
                        isCompleted
                          ? "text-green-600"
                          : "text-gray-300"
                      }
                    />

                    <div className="min-w-0 flex-1">
                      <p
                        className={`font-medium ${
                          isCompleted
                            ? "text-gray-400 line-through"
                            : "text-gray-800"
                        }`}
                      >
                        {task.title}
                      </p>

                      {task.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-gray-500">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                        <span>{formatTaskDate(task)}</span>
                        <span>Â·</span>
                        <span
                          className={
                            isCompleted
                              ? "font-medium text-green-600"
                              : task.status === "in_progress"
                                ? "font-medium text-blue-600"
                                : "font-medium text-orange-600"
                          }
                        >
                          {isCompleted
                            ? "Completed"
                            : task.status === "in_progress"
                              ? "In Progress"
                              : "Pending"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <Link
            href="/tasks"
            className="mt-5 flex w-full items-center justify-center rounded-xl border border-gray-200 py-3 text-sm font-medium text-gray-600 hover:bg-muted"
          >
            View All Tasks
          </Link>
        </div>

        {/* Existing Events Section */}
        <div className="rounded-2xl border border-gray-200 bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              Upcoming Events
            </h2>
            <CalendarDays className="text-gray-400" size={20} />
          </div>

          <div className="mt-5 space-y-4">
            {events.map((event, index) => (
              <div key={index} className="border-l-2 border-blue-500 pl-4">
                <p className="text-sm font-semibold text-gray-800">
                  {event.title}
                </p>
                <p className="mt-1 text-sm text-blue-600">{event.date}</p>
                <p className="mt-1 text-xs text-gray-500">{event.time}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dynamic Quick Access */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Link
          href="/chat"
          className="group block rounded-2xl bg-blue-50 p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-100 p-3 text-blue-700 transition-transform duration-300 group-hover:scale-110">
                <Sparkles size={22} />
              </div>
              <div>
                <h2 className="font-semibold text-gray-900">AI Assistant</h2>
                <p className="text-sm text-gray-500">
                  Your intelligent workspace companion
                </p>
              </div>
            </div>
            <ArrowUpRight className="text-blue-600 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
          </div>

          <p className="mt-4 text-sm text-gray-600">
            Upload study materials and explore your workspace assistant.
          </p>

          <div className="mt-5 flex items-center justify-between border-t border-blue-100 pt-4">
            <span className="text-sm font-medium text-blue-700">
              {documentsCount === null
                ? "Loading documents..."
                : `${documentsCount} ${documentsCount === 1 ? "document" : "documents"} uploaded`}
            </span>
            <span className="text-sm font-semibold text-blue-700">
              Open Assistant →
            </span>
          </div>
        </Link>

        <Link
          href="/notes"
          className="group block rounded-2xl bg-purple-50 p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-purple-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-purple-100 p-3 text-purple-700 transition-transform duration-300 group-hover:scale-110">
                <FileText size={22} />
              </div>
              <div>
                <h2 className="font-semibold text-gray-900">My Notes</h2>
                <p className="text-sm text-gray-500">
                  Your personal knowledge space
                </p>
              </div>
            </div>
            <ArrowUpRight className="text-purple-600 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
          </div>

          <p className="mt-4 text-sm text-gray-600">
            Keep your class notes, project ideas and important information organized.
          </p>

          <div className="mt-5 flex items-center justify-between border-t border-purple-100 pt-4">
            <span className="text-sm font-medium text-purple-700">
              {notesCount === null
                ? "Loading notes..."
                : `${notesCount} ${notesCount === 1 ? "note" : "notes"} saved`}
            </span>
            <span className="text-sm font-semibold text-purple-700">
              Open Notes →
            </span>
          </div>
        </Link>
      </section>
    </div>
  );
}
