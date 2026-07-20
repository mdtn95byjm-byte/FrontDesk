import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/")({
  component: DashboardIndex,
});

const stats = [
  {
    label: "Calls handled",
    value: "—",
    hint: "Connect your phone line",
    icon: "📞",
  },
  {
    label: "Messages",
    value: "—",
    hint: "Connect WhatsApp",
    icon: "💬",
  },
  {
    label: "Appointments",
    value: "—",
    hint: "Connect your calendar",
    icon: "📆",
  },
];

function DashboardIndex() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Overview</h1>
        <p className="mt-1 text-sm text-slate-500">
          Welcome to your FrontDesk Assistant dashboard. Here&apos;s what&apos;s
          happening with your AI receptionist.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-6 sm:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-xl">
                {stat.icon}
              </span>
              <p className="text-sm font-medium text-slate-500">{stat.label}</p>
            </div>
            <p className="mt-4 text-3xl font-bold text-slate-900">
              {stat.value}
            </p>
            <p className="mt-1 text-xs text-slate-400">{stat.hint}</p>
          </div>
        ))}
      </div>

      {/* Getting started card */}
      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Your AI receptionist is ready
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          From here you&apos;ll manage calls, messages, appointments, and
          settings. Start by setting up your business profile and connecting your
          calendar so the AI can begin booking appointments on your behalf.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href="/dashboard/profile"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600"
          >
            🏢 Set up your profile
          </a>
          <a
            href="/dashboard/calendar"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            📅 Connect your calendar
          </a>
        </div>
      </div>
    </div>
  );
}
