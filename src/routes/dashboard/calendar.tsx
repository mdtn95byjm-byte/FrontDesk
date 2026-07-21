import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/calendar")({
  component: CalendarPage,
});

function CalendarPage() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-bold text-slate-900">Calendar</h1>
      <p className="mt-1 text-sm text-slate-500">
        Connect your calendar so your AI receptionist can check availability and book
        appointments.
      </p>

      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <span className="text-4xl">📅</span>
          <h2 className="mt-4 text-lg font-semibold text-slate-700">
            Connect your Google Calendar
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-500">
            Link your Google Calendar to let your AI receptionist see your real-time
            availability and book appointments directly into your schedule.
          </p>
        </div>
      </div>
    </div>
  );
}
