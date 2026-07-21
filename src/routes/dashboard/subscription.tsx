import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@clerk/clerk-react";
import { useEffect, useState } from "react";
import { getBusinessProfile, activateCashSubscription } from "~/lib/api";
import { isWithin5MilesOfWV22HH } from "~/lib/postcode";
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

  // Cash payment state
  const [checkingEligibility, setCheckingEligibility] = useState(false);
  const [eligibilityChecked, setEligibilityChecked] = useState(false);
  const [isEligible, setIsEligible] = useState(false);
  const [eligibilityError, setEligibilityError] = useState("");
  const [activatingTier, setActivatingTier] = useState<string | null>(null);
  const [cashMessage, setCashMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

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
    alert(
      "Coming soon — connect Stripe first. This will let you subscribe to the " +
        tier +
        " plan.",
    );
  };

  const handleCheckEligibility = async () => {
    if (!business?.postcode) {
      setCashMessage({
        type: "error",
        text: "Add your postcode in Business Profile first.",
      });
      return;
    }

    setCheckingEligibility(true);
    setEligibilityError("");
    setCashMessage(null);

    try {
      const withinRange = await isWithin5MilesOfWV22HH(business.postcode);
      setIsEligible(withinRange);
      setEligibilityChecked(true);
      if (!withinRange) {
        setEligibilityError(
          "Sorry, you're outside our cash payment area. Please use card payment below.",
        );
      }
    } catch {
      setEligibilityError("Could not verify your location. Please try again.");
    } finally {
      setCheckingEligibility(false);
    }
  };

  const handleActivateCash = async (tier: string) => {
    if (!userId) return;

    setActivatingTier(tier);
    setCashMessage(null);

    try {
      const result = await activateCashSubscription({
        data: { clerkUserId: userId, tier },
      });

      if ("code" in result && result.code === "NO_DATABASE") {
        setCashMessage({ type: "error", text: result.error });
        return;
      }

      if (result.success) {
        setCashMessage({ type: "success", text: result.message });
        // Refresh business data
        const updated = await getBusinessProfile({
          data: { clerkUserId: userId },
        });
        if (!isDbError(updated) && updated) {
          setBusiness(updated);
        }
      } else {
        setCashMessage({ type: "error", text: result.message });
      }
    } catch {
      setCashMessage({
        type: "error",
        text: "Something went wrong. Please try again.",
      });
    } finally {
      setActivatingTier(null);
    }
  };

  const currentTier = business?.subscription_tier ?? null;
  const isTrialing = business?.subscription_status === "trialing";
  const isActiveCash =
    business?.subscription_status === "active" &&
    business?.payment_method === "cash";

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
          {isActiveCash && (
            <span className="font-medium text-green-600">
              Active — Cash Payment
            </span>
          )}
        </p>
      </div>

      {/* Cash Payment Card */}
      {!isActiveCash && (
        <div className="mb-8 rounded-2xl border-2 border-green-200 bg-green-50 p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-green-800">
                Local? Pay in Cash 💷
              </h2>
              <p className="mt-1 text-sm text-green-700">
                Based within 5 miles of WV2 2HH? Skip the cards and pay in
                cash.
              </p>
            </div>

            {!eligibilityChecked ? (
              <button
                type="button"
                onClick={handleCheckEligibility}
                disabled={checkingEligibility}
                className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50 shrink-0"
              >
                {checkingEligibility ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Checking...
                  </>
                ) : (
                  "Check Eligibility"
                )}
              </button>
            ) : isEligible ? (
              <span className="rounded-full bg-green-100 px-4 py-1.5 text-sm font-semibold text-green-700">
                ✅ Eligible — choose a tier below
              </span>
            ) : (
              <span className="rounded-full bg-red-100 px-4 py-1.5 text-sm font-semibold text-red-700">
                ❌ Outside area
              </span>
            )}
          </div>

          {eligibilityError && (
            <p className="mt-3 text-sm text-red-600">{eligibilityError}</p>
          )}

          {/* Cash activation buttons when eligible */}
          {isEligible && (
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {TIERS.map((tier) => {
                const isCurrentCash =
                  isActiveCash && currentTier === tier.key;
                return (
                  <div
                    key={`cash-${tier.key}`}
                    className="rounded-xl border border-green-200 bg-white p-4 text-center"
                  >
                    <h3 className="font-semibold text-slate-900">
                      {tier.name}
                    </h3>
                    <p className="text-lg font-bold text-green-700">
                      {tier.price}
                      <span className="text-xs font-normal text-slate-500">
                        /mo cash
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => handleActivateCash(tier.key)}
                      disabled={
                        activatingTier === tier.key || isCurrentCash
                      }
                      className={`mt-3 w-full rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                        isCurrentCash
                          ? "cursor-not-allowed border border-green-200 bg-green-50 text-green-600"
                          : "bg-green-600 text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                      }`}
                    >
                      {isCurrentCash
                        ? "Active (Cash)"
                        : activatingTier === tier.key
                          ? "Activating..."
                          : "Activate Cash Payment"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {cashMessage && (
            <div
              className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
                cashMessage.type === "success"
                  ? "border-green-200 bg-green-50 text-green-800"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              {cashMessage.type === "success" ? "✅ " : "❌ "}
              {cashMessage.text}
            </div>
          )}
        </div>
      )}

      {/* Stripe Tiers */}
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
