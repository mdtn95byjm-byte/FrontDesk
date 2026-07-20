import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import { getBusinessProfile } from "~/lib/api";
import type { Business, SubscriptionTier } from "~/lib/db-helpers";
import type { DbError } from "~/lib/api";

export const Route = createFileRoute("/dashboard/subscription")({
  component: SubscriptionPage,
});

// ===========================================================================
// TIER DEFINITIONS
// ===========================================================================

interface TierInfo {
  key: SubscriptionTier;
  name: string;
  price: string;
  priceMonthly: number; // GBP
  features: string[];
  highlighted?: boolean;
}

const TIERS: TierInfo[] = [
  {
    key: "starter",
    name: "Starter",
    price: "£9.99",
    priceMonthly: 9.99,
    features: [
      "WhatsApp replies",
      "Basic appointment booking",
      "Up to 50 conversations/month",
      "Email support",
    ],
  },
  {
    key: "pro",
    name: "Pro",
    price: "£19.99",
    priceMonthly: 19.99,
    highlighted: true,
    features: [
      "Full voice + WhatsApp",
      "Calendar integration",
      "Up to 200 conversations/month",
      "Priority support",
      "Custom business hours",
    ],
  },
  {
    key: "business",
    name: "Business",
    price: "£39.99",
    priceMonthly: 39.99,
    features: [
      "Everything in Pro",
      "Unlimited conversations",
      "Multi-location support",
      "Custom workflows",
      "Dedicated account manager",
      "API access",
    ],
  },
];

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

// ===========================================================================
// COMPONENT
// ===========================================================================

function SubscriptionPage() {
  const { userId } = useAuth();
  const [business, setBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    getBusinessProfile({ data: { clerkUserId: userId } }).then((result) => {
      if (cancelled) return;
      if (!isDbError(result) && result) {
        setBusiness(result);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const handleSubscribe = (tier: string) => {
    alert("Coming soon — connect Stripe first. This will let you subscribe to the " + tier + " plan.");
  };

  const currentTier = business?.subscription_tier ?? null;
  const isTrialing = business?.subscription_status === "trialing";

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="animate-pulse space-y-6">
          <div className="h-7 w-48 rounded bg-slate-200" />
          <div className="grid gap-6 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 rounded-xl bg-slate-100" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Plans & Pricing</h1>
        <p className="mt-2 text-sm text-slate-500">
          Choose the plan that fits your business.{" "}
          {isTrialing && (
            <span className="font-medium text-indigo-600">
              You're currently on a free trial.
            </span>
          )}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {TIERS.map((tier) => {
          const isCurrent = currentTier === tier.key;
          return (
            <div
              key={tier.key}
              className={`relative rounded-2xl border bg-white p-8 shadow-sm transition-shadow hover:shadow-md ${
                tier.highlighted
                  ? "border-indigo-300 ring-2 ring-indigo-100"
                  : "border-slate-200"
              }`}
            >
              {tier.highlighted && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-indigo-500 px-4 py-1 text-xs font-semibold text-white">
                  Most popular
                </span>
              )}

              <h2 className="text-xl font-semibold text-slate-900">
                {tier.name}
              </h2>
              <p className="mt-3">
                <span className="text-4xl font-bold text-slate-900">
                  {tier.price}
                </span>
                <span className="text-sm text-slate-500">/month</span>
              </p>

              <ul className="mt-6 space-y-3">
                {tier.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2 text-sm text-slate-600"
                  >
                    <svg
                      className="mt-0.5 h-4 w-4 shrink-0 text-green-500"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    {feature}
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => handleSubscribe(tier.name)}
                disabled={isCurrent && !isTrialing}
                className={`mt-8 w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                  isCurrent && !isTrialing
                    ? "cursor-not-allowed border border-slate-200 bg-slate-50 text-slate-400"
                    : tier.highlighted
                      ? "bg-indigo-500 text-white hover:bg-indigo-600"
                      : "border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                }`}
              >
                {isCurrent && !isTrialing
                  ? "Current plan"
                  : isCurrent && isTrialing
                    ? "Upgrade from trial"
                    : "Subscribe"}
              </button>
            </div>
          );
        })}
      </div>

      <p className="mt-8 text-center text-xs text-slate-400">
        All prices in GBP. Stripe integration coming soon — subscribe buttons
        will connect to our payment processor.
      </p>
    </div>
  );
}
