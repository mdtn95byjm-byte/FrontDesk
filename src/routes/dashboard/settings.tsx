import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
      <p className="mt-1 text-sm text-slate-500">
        Manage your account, team access, and notification preferences.
      </p>

      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <span className="text-4xl">⚙️</span>
          <h2 className="mt-4 text-lg font-semibold text-slate-700">
            Manage your account settings
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-500">
            Update your email preferences, team members, and notification settings. Control
            how your AI receptionist operates across your business.
          </p>
        </div>
      </div>
    </div>
  );
}
