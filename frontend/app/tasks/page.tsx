"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import {
  Calendar,
  CheckCircle2,
  Clock3,
  ListTodo,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { Task, TaskPriority, TaskStatus } from "@/types/workspace";

type StatusFilter = "all" | "pending" | "completed";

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


const PRIORITY_STYLES: Record<
  TaskPriority,
  { label: string; badgeClass: string }
> = {
  high: {
    label: "High",
    badgeClass: "border-red-200 bg-red-50 text-red-700",
  },
  medium: {
    label: "Medium",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-700",
  },
  low: {
    label: "Low",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
  },
};

const STATUS_STYLES: Record<
  TaskStatus,
  { label: string; badgeClass: string }
> = {
  todo: {
    label: "Pending",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
  },
  in_progress: {
    label: "In Progress",
    badgeClass: "border-blue-200 bg-blue-50 text-blue-700",
  },
  done: {
    label: "Completed",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
};

function formatDueDate(dueDate?: string | null): string {
  if (!dueDate) {
    return "No due date";
  }

  const parsed = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return dueDate;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

export default function TasksPage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadTasks() {
      try {
        setApiError("");

        // Verify the user's HttpOnly session first.
        await apiFetch<{ id: string }>("/api/auth/me");

        if (!active) return;

        setIsAuthenticated(true);

        // Load tasks only after successful authentication.
        const response = await apiFetch<ApiTask[]>("/api/tasks/");

        if (active) {
          setTasks(response.map(normalizeTask));
        }
      } catch (error) {
        if (!active) return;

        if (error instanceof ApiError && error.status === 401) {
          setIsAuthenticated(false);
          router.replace("/auth");
          return;
        }

        setApiError(
          error instanceof Error ? error.message : "Could not load tasks.",
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadTasks();

    return () => {
      active = false;
    };
  }, [router]);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("medium");
  const [newStatus, setNewStatus] = useState<TaskStatus>("todo");
  const [newDueDate, setNewDueDate] = useState("");
  const [formError, setFormError] = useState("");

  const counts = useMemo(() => {
    const completed = tasks.filter((task) => task.status === "done").length;
    const pending = tasks.length - completed;
    return {
      all: tasks.length,
      pending,
      completed,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return tasks.filter((task) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "completed" && task.status === "done") ||
        (statusFilter === "pending" && task.status !== "done");

      if (!matchesStatus) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const titleMatch = task.title.toLowerCase().includes(normalizedQuery);
      const descriptionMatch = (task.description ?? "")
        .toLowerCase()
        .includes(normalizedQuery);

      return titleMatch || descriptionMatch;
    });
  }, [tasks, searchQuery, statusFilter]);

  async function handleToggleComplete(taskId: string, checked: boolean) {
    try {
      setApiError("");

      const updatedTask = await apiFetch<ApiTask>(
        `/api/tasks/${taskId}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: checked ? "done" : "todo",
            updated_at: new Date().toISOString(),
          }),
        },
      );

      const savedTask = normalizeTask(updatedTask);
      setTasks((prev) =>
        prev.map((task) => task.id === taskId ? savedTask : task),
      );
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : "Could not update task.",
      );
    }
  }

  async function handleDeleteTask(taskId: string) {
    try {
      setApiError("");

      await apiFetch<{ message: string }>(`/api/tasks/${taskId}`, {
        method: "DELETE",
      });

      setTasks((prev) => prev.filter((task) => task.id !== taskId));
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : "Could not delete task.",
      );
    }
  }

  function resetForm() {
    setNewTitle("");
    setNewDescription("");
    setNewPriority("medium");
    setNewStatus("todo");
    setNewDueDate("");
    setFormError("");
  }

  function handleOpenAddDialog() {
    resetForm();
    setIsAddDialogOpen(true);
  }

  async function handleAddTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTitle = newTitle.trim();

    if (!trimmedTitle) {
      setFormError("Please enter a task title.");
      return;
    }

    const now = new Date().toISOString();

    try {
      setApiError("");

      const createdTask = await apiFetch<ApiTask>("/api/tasks/", {
        method: "POST",
        body: JSON.stringify({
          title: trimmedTitle,
          description: newDescription.trim() || null,
          status: newStatus,
          priority: newPriority,
          due_date: newDueDate || null,
          created_at: now,
          updated_at: now,
        }),
      });

      setTasks((prev) => [normalizeTask(createdTask), ...prev]);
      setIsAddDialogOpen(false);
      resetForm();
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : "Could not create task.",
      );
    }
  }

  function handleClearFilters() {
    setSearchQuery("");
    setStatusFilter("all");
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-md py-12 text-center">
        <p className="text-sm text-slate-600">
          {apiError || "Checking your account..."}
        </p>
        <a
          href="/auth"
          className="mt-4 inline-block text-sm font-medium text-blue-600 hover:underline"
        >
          Go to sign in
        </a>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            My Tasks
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, organize, and track your tasks in one place.
          </p>
        </div>

        <Button
          onClick={handleOpenAddDialog}
          className="h-10 w-full rounded-xl bg-blue-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-blue-700 sm:w-auto"
        >
          <Plus className="size-4" />
          Add Task
        </Button>
      </section>

      {/* Summary Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="rounded-2xl border border-slate-200/80 bg-card py-4 shadow-sm ring-0">
          <CardContent className="flex items-center justify-between px-5">
            <div>
              <p className="text-sm font-medium text-slate-500">Total Tasks</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {counts.all}
              </p>
            </div>
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
              <ListTodo className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-slate-200/80 bg-card py-4 shadow-sm ring-0">
          <CardContent className="flex items-center justify-between px-5">
            <div>
              <p className="text-sm font-medium text-slate-500">Pending</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {counts.pending}
              </p>
            </div>
            <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
              <Clock3 className="size-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-slate-200/80 bg-card py-4 shadow-sm ring-0">
          <CardContent className="flex items-center justify-between px-5">
            <div>
              <p className="text-sm font-medium text-slate-500">Completed</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {counts.completed}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
              <CheckCircle2 className="size-5" />
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Search & Filter Controls */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks by title or description..."
            aria-label="Search tasks"
            className="h-9 rounded-xl border-slate-200 bg-muted/70 pr-8 pl-9 text-sm focus-visible:bg-card"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <Tabs
          value={statusFilter}
          onValueChange={(value) => setStatusFilter(value as StatusFilter)}
          className="w-full sm:w-auto"
        >
          <TabsList className="grid h-9 w-full grid-cols-3 rounded-xl bg-slate-100 p-1 sm:inline-flex sm:w-auto">
            <TabsTrigger
              value="all"
              className="rounded-lg px-3 text-xs sm:text-sm"
            >
              All ({counts.all})
            </TabsTrigger>
            <TabsTrigger
              value="pending"
              className="rounded-lg px-3 text-xs sm:text-sm"
            >
              Pending ({counts.pending})
            </TabsTrigger>
            <TabsTrigger
              value="completed"
              className="rounded-lg px-3 text-xs sm:text-sm"
            >
              Completed ({counts.completed})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </section>

      {apiError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {apiError}
        </div>
      )}

      {isLoading && (
        <p className="py-4 text-center text-sm text-slate-500">
          Loading your tasks...
        </p>
      )}

      {/* Task List */}
      <section className="space-y-3" aria-label="Task list">
        {!isLoading && filteredTasks.length === 0 ? (
          <Card className="rounded-2xl border border-dashed border-slate-300 bg-card py-10 shadow-none ring-0">
            <CardContent className="flex flex-col items-center justify-center px-6 text-center">
              <div className="rounded-full bg-slate-100 p-3 text-slate-500">
                <ListTodo className="size-6" />
              </div>
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                No tasks found
              </h2>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                {searchQuery || statusFilter !== "all"
                  ? "No tasks match your current search or status filter."
                  : "Get started by adding your first task to the workspace."}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {(searchQuery || statusFilter !== "all") && (
                  <Button
                    variant="outline"
                    onClick={handleClearFilters}
                    className="h-9 rounded-xl"
                  >
                    Clear filters
                  </Button>
                )}
                <Button
                  onClick={handleOpenAddDialog}
                  className="h-9 rounded-xl bg-blue-600 text-white hover:bg-blue-700"
                >
                  <Plus className="size-4" />
                  Add Task
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          filteredTasks.map((task) => {
            const isCompleted = task.status === "done";
            const priorityStyle = PRIORITY_STYLES[task.priority];
            const statusStyle = STATUS_STYLES[task.status];

            return (
              <Card
                key={task.id}
                className="rounded-2xl border border-slate-200/80 bg-card py-4 shadow-sm ring-0 transition-colors hover:border-slate-300"
              >
                <CardContent className="flex items-start gap-3.5 px-5 sm:gap-4">
                  <div className="pt-0.5">
                    <Checkbox
                      checked={isCompleted}
                      onCheckedChange={(checked) =>
                        handleToggleComplete(task.id, Boolean(checked))
                      }
                      aria-label={`Mark "${task.title}" as ${
                        isCompleted ? "pending" : "completed"
                      }`}
                      className="size-5 rounded-md border-slate-300 data-checked:border-blue-600 data-checked:bg-blue-600"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2
                        className={`text-base font-semibold leading-snug ${
                          isCompleted
                            ? "text-slate-400 line-through"
                            : "text-slate-900"
                        }`}
                      >
                        {task.title}
                      </h2>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${priorityStyle.badgeClass}`}
                        >
                          {priorityStyle.label} Priority
                        </Badge>
                        <Badge
                          variant="outline"
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusStyle.badgeClass}`}
                        >
                          {statusStyle.label}
                        </Badge>
                      </div>
                    </div>

                    {task.description && (
                      <p
                        className={`text-sm leading-relaxed ${
                          isCompleted ? "text-slate-400" : "text-slate-600"
                        }`}
                      >
                        {task.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <Calendar className="size-3.5 text-slate-400" />
                        <span>Due: {formatDueDate(task.due_date)}</span>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDeleteTask(task.id)}
                        aria-label={`Delete "${task.title}"`}
                        className="text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </section>

      {/* Add Task Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="rounded-2xl p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-slate-900">
              Add New Task
            </DialogTitle>
            <DialogDescription>
              Create and save a task to your workspace.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddTask} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="task-title"
                className="text-sm font-medium text-slate-700"
              >
                Title <span className="text-red-500">*</span>
              </label>
              <Input
                id="task-title"
                value={newTitle}
                onChange={(e) => {
                  setNewTitle(e.target.value);
                  if (formError) setFormError("");
                }}
                placeholder="e.g., Finish API integration notes"
                className="h-9 rounded-xl"
                autoFocus
              />
              {formError && (
                <p className="text-xs font-medium text-red-600">{formError}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-description"
                className="text-sm font-medium text-slate-700"
              >
                Description
              </label>
              <Textarea
                id="task-description"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Add details or next steps for this task..."
                rows={3}
                className="rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">
                  Priority
                </label>
                <Select
                  value={newPriority}
                  onValueChange={(value) => {
                    if (value) setNewPriority(value as TaskPriority);
                  }}
                >
                  <SelectTrigger className="h-9 w-full rounded-xl">
                    <SelectValue>{PRIORITY_STYLES[newPriority].label}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">
                  Status
                </label>
                <Select
                  value={newStatus}
                  onValueChange={(value) => {
                    if (value) setNewStatus(value as TaskStatus);
                  }}
                >
                  <SelectTrigger className="h-9 w-full rounded-xl">
                    <SelectValue>{STATUS_STYLES[newStatus].label}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todo">Pending</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="done">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-due-date"
                className="text-sm font-medium text-slate-700"
              >
                Due Date
              </label>
              <Input
                id="task-due-date"
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="h-9 rounded-xl"
              />
            </div>

            <DialogFooter className="-mx-6 -mb-6 mt-2 rounded-b-2xl px-6 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddDialogOpen(false)}
                className="h-9 rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-9 rounded-xl bg-blue-600 text-white hover:bg-blue-700"
              >
                Create Task
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

