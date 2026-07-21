import { useAuth, UserButton } from "@clerk/clerk-react";
import { Outlet, createFileRoute, useNavigate, useLocation, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getBusinessProfile } from "~/lib/api";
import type { Business } from "~/lib/db-helpers";
import type { DbError } from "~/lib/api";

export const Route = createFileRoute("/dashboard")({
  component: DashboardLayout,
});

// ===========================================================================
// HELPERS
// ===========================================================================

function isDbError(result: unknown): result is DbError {
  return (
    typeof result === "object" &&
    result !== null &&
    "code" in result &&
    (result as DbError).code === "NO_DATABASE"
  );
}

function daysBetween(a: Date, b: Date): number {
  return Math.ceil((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

// ===========================================================================
// COMPONENT
// ===========================================================================

function DashboardLayout() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const clerkConfigured = !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Business state
  const [business, setBusiness] = useState<Business | null>(null);
  const [businessLoading, setBusinessLoading] = useState(true);

  // Redirect unauthenticated users to sign-in (only when Clerk is configured)
  useEffect(() => {
    if (clerkConfigured && isLoaded && !isSignedIn) {
      navigate({ to: "/sign-in" });
    }
  }, [clerkConfigured, isLoaded, isSignedIn, navigate]);

  // Load business profile
  useEffect(() => {
    if (!userId || !isLoaded) return;
    let cancelled = false;

    getBusinessProfile({ data: { clerkUserId: userId } }).then((result) => {
      if (cancelled) return;
      if (!isDbError(result) && result) {
        setBusiness(result);
      } else if (!isDbError(result) && !result) {
        // No business record yet — redirect to onboarding
        navigate({ to: "/onboarding" });
      }
      setBusinessLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [userId, isLoaded, navigate]);

  // Show a loading state while Clerk initialises
  if (clerkConfigured && !isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-500" />
      </div>
    );
  }

  // When Clerk is configured but the user isn't signed in, the useEffect
  // redirect will fire — show nothing while it happens
  if (clerkConfigured && !isSignedIn) {
    return null;
  }

  // Loading business data
  if (businessLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-500" />
      </div>
    );
  }

  // --- Trial status ---
  const now = new Date();
  const trialEnd = business?.trial_ends_at
    ? new Date(business.trial_ends_at)
    : null;
  const isActiveCash =
    business?.subscription_status === "active" &&
    business?.payment_method === "cash";
  const trialActive =
    !isActiveCash &&
    business?.subscription_status === "trialing" &&
    trialEnd &&
    trialEnd > now;
  const trialExpired =
    !isActiveCash &&
    business?.subscription_status === "trialing" &&
    trialEnd &&
    trialEnd <= now;
  const daysLeft = trialEnd ? daysBetween(trialEnd, now) : 0;

  // Gate: if trial expired and not on subscription page, redirect
  const isSubscriptionPage =
    location.pathname === "/dashboard/subscription";
  useEffect(() => {
    if (trialExpired && !isSubscriptionPage) {
      navigate({ to: "/dashboard/subscription" });
    }
  }, [trialExpired, isSubscriptionPage, navigate]);

  const navItems = [
    { to: "/dashboard", label: "Overview", icon: "📊" },
    { to: "/dashboard/profile", label: "Business Profile", icon: "🏢" },
    { to: "/dashboard/services", label: "Services", icon: "🔧" },
    { to: "/dashboard/calendar", label: "Calendar", icon: "📅" },
    { to: "/dashboard/subscription", label: "Subscription", icon: "💳" },
    { to: "/dashboard/settings", label: "Settings", icon: "⚙️" },
  ];

  const isActive = (path: string) => {
    if (path === "/dashboard") {
      return (
        location.pathname === "/dashboard" ||
        location.pathname === "/dashboard/"
      );
    }
    return location.pathname.startsWith(path);
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Mobile backdrop overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 transition-opacity lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-60 transform border-r border-slate-200 bg-white transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Sidebar header */}
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold text-white">
            F
          </span>
          <span className="text-lg font-semibold text-slate-900">
            FrontDesk Assistant
          </span>
        </div>

        {/* Nav links */}
        <nav className="mt-4 px-3">
          {navItems.map((item) => {
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
                onClick={() => setSidebarOpen(false)}
              >
                <span className="text-lg">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Header */}
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-8">
          <button
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
              />
            </svg>
          </button>

          <div className="flex items-center gap-4 ml-auto">
            {clerkConfigured ? (
              <UserButton
                afterSignOutUrl="/"
                appearance={{
                  elements: {
                    userButtonAvatarBox: "h-9 w-9",
                  },
                }}
              />
            ) : (
              <span className="text-sm text-slate-400">
                Auth not configured
              </span>
            )}
          </div>
        </header>

        {/* Trial banner */}
        {trialActive && (
          <div className="border-b border-indigo-200 bg-indigo-50 px-4 py-3">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-indigo-800">
                🎉 Your free trial ends in {daysLeft} day{daysLeft !== 1 ? "s" : ""}.{" "}
                <Link
                  to="/dashboard/subscription"
                  className="font-semibold underline hover:text-indigo-600"
                >
                  Upgrade now →
                </Link>
              </p>
            </div>
          </div>
        )}

        {trialExpired && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-3">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-red-800">
                ⚠️ Your trial has ended.{" "}
                <Link
                  to="/dashboard/subscription"
                  className="font-semibold underline hover:text-red-600"
                >
                  Subscribe to continue →
                </Link>
              </p>
            </div>
          </div>
        )}

        {isActiveCash && (
          <div className="border-b border-green-200 bg-green-50 px-4 py-3">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-green-800">
                ✅ Active — Cash Payment
              </p>
            </div>
          </div>
        )}

        {/* Page content */}
        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
