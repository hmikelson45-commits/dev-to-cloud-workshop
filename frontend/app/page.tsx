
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

const tasks = [
  { title: "Complete frontend setup", time: "Today · 10:00 AM", done: true },
  { title: "Review Data Structures", time: "Today · 2:00 PM", done: false },
  { title: "Prepare project documentation", time: "Tomorrow · 11:00 AM", done: false },
];

const events = [
  { title: "Computer Networks Lab", date: "Today", time: "2:00 PM – 4:00 PM" },
  { title: "AI Assignment Submission", date: "Tomorrow", time: "11:59 PM" },
  { title: "Project Review", date: "Friday", time: "10:30 AM" },
];

export default function Home() {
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

        <button className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700">
          <Plus size={18} />
          Create New Task
        </button>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Total Tasks</span>
            <Target className="text-blue-600" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">12</p>
          <p className="mt-2 text-sm text-gray-500">Tasks in your workspace</p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Completed</span>
            <CheckCircle2 className="text-green-600" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">5</p>
          <p className="mt-2 text-sm text-gray-500">Tasks finished</p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Pending</span>
            <Clock3 className="text-orange-500" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">7</p>
          <p className="mt-2 text-sm text-gray-500">Tasks to complete</p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500">Upcoming Events</span>
            <CalendarDays className="text-purple-600" size={20} />
          </div>
          <p className="mt-3 text-3xl font-bold text-gray-900">3</p>
          <p className="mt-2 text-sm text-gray-500">Scheduled events</p>
        </div>
      </section>

      {/* Main content */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Tasks */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">My Tasks</h2>
              <p className="mt-1 text-sm text-gray-500">
                Stay on top of your work
              </p>
            </div>
            <ArrowUpRight className="text-gray-400" size={20} />
          </div>

          <div className="mt-5 space-y-4">
            {tasks.map((task, index) => (
              <div
                key={index}
                className="flex items-start gap-3 rounded-xl border border-gray-100 p-4"
              >
                <CheckCircle2
                  size={20}
                  className={task.done ? "text-green-600" : "text-gray-300"}
                />
                <div className="flex-1">
                  <p
                    className={`font-medium ${task.done
                      ? "text-gray-400 line-through"
                      : "text-gray-800"
                      }`}
                  >
                    {task.title}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">{task.time}</p>
                </div>
              </div>
            ))}
          </div>

          <button className="mt-5 w-full rounded-xl border border-gray-200 py-3 text-sm font-medium text-gray-600 hover:bg-gray-50">
            View All Tasks
          </button>
        </div>

        {/* Events */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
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

      {/* Quick access */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-blue-50 p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <Sparkles size={22} />
            </div>
            <div>
              <h2 className="font-semibold text-gray-900">AI Assistant</h2>
              <p className="text-sm text-gray-500">
                Your intelligent workspace companion
              </p>
            </div>
          </div>
          <p className="mt-4 text-sm text-gray-600">
            Get ready to organize documents and ask questions from your study
            materials.
          </p>
        </div>

        <div className="rounded-2xl bg-purple-50 p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-purple-100 p-3 text-purple-700">
              <FileText size={22} />
            </div>
            <div>
              <h2 className="font-semibold text-gray-900">My Notes</h2>
              <p className="text-sm text-gray-500">
                Keep important information in one place
              </p>
            </div>
          </div>
          <p className="mt-4 text-sm text-gray-600">
            Create and organize notes for your classes, projects and ideas.
          </p>
        </div>
      </section>
    </div>
  );
}
