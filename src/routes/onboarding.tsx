import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@clerk/clerk-react";
import { useEffect, useState, useCallback } from "react";
import {
  saveBusinessProfile,
  saveService,
  getBusinessProfile,
} from "~/lib/api";
import type { BusinessVertical } from "~/lib/db-helpers";
import type { DbError } from "~/lib/api";

export const Route = createFileRoute("/onboarding")({
  component: OnboardingWizard,
});

// ===========================================================================
// CONSTANTS
// ===========================================================================

const VERTICALS: { value: BusinessVertical; label: string }[] = [
  { value: "barber", label: "Barber / Salon" },
  { value: "dentist", label: "Dentist" },
  { value: "garage", label: "Car Garage" },
  { value: "estate_agent", label: "Estate Agent" },
  { value: "gym", label: "Gyms & PTs" },
  { value: "other" as BusinessVertical, label: "Other — specify below" },
];

const TIMEZONES = [
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Dublin",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Australia/Sydney",
];

type DayKey =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

const DAYS: { key: DayKey; label: string }[] = [
  { key: "monday", label: "Monday" },
  { key: "tuesday", label: "Tuesday" },
  { key: "wednesday", label: "Wednesday" },
  { key: "thursday", label: "Thursday" },
  { key: "friday", label: "Friday" },
  { key: "saturday", label: "Saturday" },
  { key: "sunday", label: "Sunday" },
];

interface DayHours {
  open: string;
  close: string;
  enabled: boolean;
}

interface ServiceDraft {
  key: string; // temp client-side id
  name: string;
  duration_minutes: number | "";
}

function defaultDayHours(enabled: boolean): DayHours {
  return { open: "09:00", close: "17:00", enabled };
}

function defaultBusinessHours(): Record<DayKey, DayHours> {
  return {
    monday: defaultDayHours(true),
    tuesday: defaultDayHours(true),
    wednesday: defaultDayHours(true),
    thursday: defaultDayHours(true),
    friday: defaultDayHours(true),
    saturday: defaultDayHours(false),
    sunday: defaultDayHours(false),
  };
}

function isDbError(result: unknown): result is DbError {
  return (
    typeof result === "object" &&
    result !== null &&
    "code" in result &&
    (result as DbError).code === "NO_DATABASE"
  );
}

const STEPS = ["Business Details", "Services", "Hours"];

// ===========================================================================
// COMPONENT
// ===========================================================================

function OnboardingWizard() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Check if user already has a business → redirect to dashboard
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      navigate({ to: "/sign-in" });
      return;
    }
    if (!userId) return;

    getBusinessProfile({ data: { clerkUserId: userId } }).then((result) => {
      if (!isDbError(result) && result && result.name !== "My Business") {
        // User has already completed onboarding — redirect to dashboard
        navigate({ to: "/dashboard" });
      } else {
        setChecking(false);
      }
    });
  }, [isLoaded, isSignedIn, userId, navigate]);

  // Step 1 — Business Details
  const [name, setName] = useState("");
  const [vertical, setVertical] = useState<BusinessVertical>("barber");
  const [customVertical, setCustomVertical] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [email, setEmail] = useState("");
  const [postcode, setPostcode] = useState("");

  // Step 2 — Services
  const [services, setServices] = useState<ServiceDraft[]>([
    { key: crypto.randomUUID(), name: "", duration_minutes: "" },
  ]);

  // Step 3 — Business Hours
  const [timezone, setTimezone] = useState("Europe/London");
  const [businessHours, setBusinessHours] =
    useState<Record<DayKey, DayHours>>(defaultBusinessHours());

  const [step1Errors, setStep1Errors] = useState<Record<string, string>>({});
  const [step2Errors, setStep2Errors] = useState<Record<string, string>>({});

  // --- Step 1 validation ---
  const validateStep1 = (): boolean => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = "Business name is required";
    if (vertical === ("other" as BusinessVertical) && !customVertical.trim()) {
      errs.customVertical = "Please specify your business type";
    }
    if (!phoneNumber.trim()) {
      errs.phoneNumber = "Phone number is required";
    } else if (
      !/^(\+44|0)\d{9,10}$/.test(phoneNumber.replace(/\s/g, ""))
    ) {
      errs.phoneNumber = "Enter a valid UK phone number";
    }
    if (
      whatsappNumber.trim() &&
      !/^(\+44|0)\d{9,10}$/.test(whatsappNumber.replace(/\s/g, ""))
    ) {
      errs.whatsappNumber = "Enter a valid UK phone number";
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Enter a valid email address";
    }
    if (postcode.trim() && !/^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i.test(postcode.trim())) {
      errs.postcode = "Enter a valid UK postcode (e.g. WV2 2HH)";
    }
    setStep1Errors(errs);
    return Object.keys(errs).length === 0;
  };

  // --- Step 2 validation ---
  const validateStep2 = (): boolean => {
    const errs: Record<string, string> = {};
    const filled = services.filter((s) => s.name.trim());
    if (filled.length === 0) {
      errs.services = "Add at least one service";
    }
    for (let i = 0; i < services.length; i++) {
      const s = services[i];
      if (s.name.trim() && (s.duration_minutes === "" || (s.duration_minutes as number) <= 0)) {
        errs[`duration_${i}`] = "Duration required";
      }
    }
    setStep2Errors(errs);
    return Object.keys(errs).length === 0;
  };

  // --- Service helpers ---
  const addService = () => {
    setServices((prev) => [
      ...prev,
      { key: crypto.randomUUID(), name: "", duration_minutes: "" },
    ]);
  };

  const removeService = (key: string) => {
    setServices((prev) => prev.filter((s) => s.key !== key));
  };

  const updateServiceField = (
    key: string,
    field: "name" | "duration_minutes",
    value: string,
  ) => {
    setServices((prev) =>
      prev.map((s) =>
        s.key === key
          ? { ...s, [field]: field === "duration_minutes" ? (value === "" ? "" : Number(value)) : value }
          : s,
      ),
    );
  };

  // --- Hours helpers ---
  const toggleDay = useCallback((day: DayKey) => {
    setBusinessHours((prev) => ({
      ...prev,
      [day]: { ...prev[day], enabled: !prev[day].enabled },
    }));
  }, []);

  const updateDayTime = useCallback(
    (day: DayKey, field: "open" | "close", value: string) => {
      setBusinessHours((prev) => ({
        ...prev,
        [day]: { ...prev[day], [field]: value },
      }));
    },
    [],
  );

  // --- Navigation ---
  const handleNext = () => {
    if (step === 0) {
      if (!validateStep1()) return;
    }
    if (step === 1) {
      if (!validateStep2()) return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const handleBack = () => {
    setStep((s) => Math.max(s - 1, 0));
  };

  // --- Submit ---
  const handleComplete = async () => {
    if (!validateStep2()) {
      setStep(1);
      return;
    }
    if (!userId) {
      setErrorMsg("You must be signed in.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    try {
      // 1. Save business profile
      const effectiveVertical =
        vertical === ("other" as BusinessVertical) ? customVertical.trim() : vertical;

      const profileResult = await saveBusinessProfile({
        data: {
          name: name.trim(),
          vertical: effectiveVertical,
          phone_number: phoneNumber.trim() || null,
          whatsapp_number: whatsappNumber.trim() || null,
          email: email.trim() || null,
          postcode: postcode.trim() || null,
          business_hours: businessHours as Record<string, unknown>,
          timezone,
          clerkUserId: userId,
        },
      });

      if (isDbError(profileResult)) {
        setErrorMsg(profileResult.error);
        setSubmitting(false);
        return;
      }

      // 2. Save each service
      const filledServices = services.filter((s) => s.name.trim());
      for (const svc of filledServices) {
        await saveService({
          data: {
            name: svc.name.trim(),
            duration_minutes: svc.duration_minutes as number,
            clerkUserId: userId,
          },
        });
      }

      // 3. Redirect to dashboard
      navigate({ to: "/dashboard" });
    } catch {
      setErrorMsg("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // --- Loading state ---
  if (!isLoaded || checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-500" />
      </div>
    );
  }

  if (!isSignedIn) return null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="mb-8 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500 text-xl font-bold text-white">
            F
          </span>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Set up your FrontDesk Assistant
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Complete these steps to start your 7-day free trial.
          </p>
        </div>

        {/* Progress bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {STEPS.map((label, i) => (
              <div key={label} className="flex items-center">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                    i < step
                      ? "bg-indigo-500 text-white"
                      : i === step
                        ? "bg-indigo-500 text-white ring-4 ring-indigo-100"
                        : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {i < step ? "✓" : i + 1}
                </div>
                {i < STEPS.length - 1 && (
                  <div
                    className={`mx-2 h-0.5 w-12 sm:w-24 ${
                      i < step ? "bg-indigo-500" : "bg-slate-200"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-slate-500">
            {STEPS.map((label, i) => (
              <span
                key={label}
                className={i === step ? "font-semibold text-indigo-600" : ""}
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        {/* Step content */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {step === 0 && (
            <Step1BusinessDetails
              name={name}
              setName={setName}
              vertical={vertical}
              setVertical={setVertical}
              customVertical={customVertical}
              setCustomVertical={setCustomVertical}
              phoneNumber={phoneNumber}
              setPhoneNumber={setPhoneNumber}
              whatsappNumber={whatsappNumber}
              setWhatsappNumber={setWhatsappNumber}
              email={email}
              setEmail={setEmail}
              postcode={postcode}
              setPostcode={setPostcode}
              errors={step1Errors}
            />
          )}

          {step === 1 && (
            <Step2Services
              services={services}
              addService={addService}
              removeService={removeService}
              updateServiceField={updateServiceField}
              errors={step2Errors}
            />
          )}

          {step === 2 && (
            <Step3Hours
              businessHours={businessHours}
              timezone={timezone}
              setTimezone={setTimezone}
              toggleDay={toggleDay}
              updateDayTime={updateDayTime}
              days={DAYS}
            />
          )}
        </div>

        {/* Error */}
        {errorMsg && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            ❌ {errorMsg}
          </div>
        )}

        {/* Navigation */}
        <div className="mt-6 flex items-center justify-between">
          <button
            type="button"
            onClick={handleBack}
            disabled={step === 0}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ← Back
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={handleNext}
              className="rounded-lg bg-indigo-500 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600"
            >
              Next →
            </button>
          ) : (
            <button
              type="button"
              onClick={handleComplete}
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Setting up...
                </>
              ) : (
                "Start Free Trial →"
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ===========================================================================
// STEP 1 — Business Details
// ===========================================================================

function Step1BusinessDetails({
  name,
  setName,
  vertical,
  setVertical,
  customVertical,
  setCustomVertical,
  phoneNumber,
  setPhoneNumber,
  whatsappNumber,
  setWhatsappNumber,
  email,
  setEmail,
  postcode,
  setPostcode,
  errors,
}: {
  name: string;
  setName: (v: string) => void;
  vertical: BusinessVertical;
  setVertical: (v: BusinessVertical) => void;
  customVertical: string;
  setCustomVertical: (v: string) => void;
  phoneNumber: string;
  setPhoneNumber: (v: string) => void;
  whatsappNumber: string;
  setWhatsappNumber: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  postcode: string;
  setPostcode: (v: string) => void;
  errors: Record<string, string>;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-slate-900">
        Tell us about your business
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        This helps the AI receptionist understand your business.
      </p>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {/* Name */}
        <div className="sm:col-span-2">
          <label
            htmlFor="onb-name"
            className="block text-sm font-medium text-slate-700"
          >
            Business name <span className="text-red-500">*</span>
          </label>
          <input
            id="onb-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              errors.name ? "border-red-300 bg-red-50" : "border-slate-300"
            }`}
            placeholder="e.g. Tony's Barbers"
          />
          {errors.name && (
            <p className="mt-1 text-xs text-red-600">{errors.name}</p>
          )}
        </div>

        {/* Vertical */}
        <div>
          <label
            htmlFor="onb-vertical"
            className="block text-sm font-medium text-slate-700"
          >
            Business type <span className="text-red-500">*</span>
          </label>
          <select
            id="onb-vertical"
            value={vertical}
            onChange={(e) => setVertical(e.target.value as BusinessVertical)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {VERTICALS.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
          {vertical === ("other" as BusinessVertical) && (
            <div className="mt-3">
              <label
                htmlFor="onb-custom-vertical"
                className="block text-sm font-medium text-slate-700"
              >
                Specify your business type{" "}
                <span className="text-red-500">*</span>
              </label>
              <input
                id="onb-custom-vertical"
                type="text"
                value={customVertical}
                onChange={(e) => setCustomVertical(e.target.value)}
                className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  errors.customVertical
                    ? "border-red-300 bg-red-50"
                    : "border-slate-300"
                }`}
                placeholder="e.g. Florist, Plumber, Accountant..."
              />
              {errors.customVertical && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.customVertical}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Phone */}
        <div>
          <label
            htmlFor="onb-phone"
            className="block text-sm font-medium text-slate-700"
          >
            Phone number <span className="text-red-500">*</span>
          </label>
          <input
            id="onb-phone"
            type="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              errors.phoneNumber
                ? "border-red-300 bg-red-50"
                : "border-slate-300"
            }`}
            placeholder="+44 20 1234 5678"
          />
          {errors.phoneNumber && (
            <p className="mt-1 text-xs text-red-600">{errors.phoneNumber}</p>
          )}
        </div>

        {/* WhatsApp */}
        <div>
          <label
            htmlFor="onb-wa"
            className="block text-sm font-medium text-slate-700"
          >
            WhatsApp number{" "}
            <span className="text-slate-400">(optional)</span>
          </label>
          <input
            id="onb-wa"
            type="tel"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              errors.whatsappNumber
                ? "border-red-300 bg-red-50"
                : "border-slate-300"
            }`}
            placeholder="+44 20 1234 5678"
          />
          {errors.whatsappNumber && (
            <p className="mt-1 text-xs text-red-600">
              {errors.whatsappNumber}
            </p>
          )}
        </div>

        {/* Email */}
        <div>
          <label
            htmlFor="onb-email"
            className="block text-sm font-medium text-slate-700"
          >
            Email <span className="text-slate-400">(optional)</span>
          </label>
          <input
            id="onb-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              errors.email ? "border-red-300 bg-red-50" : "border-slate-300"
            }`}
            placeholder="hello@tonysbarbers.co.uk"
          />
          {errors.email && (
            <p className="mt-1 text-xs text-red-600">{errors.email}</p>
          )}
        </div>

        {/* Postcode */}
        <div>
          <label
            htmlFor="onb-postcode"
            className="block text-sm font-medium text-slate-700"
          >
            Postcode <span className="text-slate-400">(optional)</span>
          </label>
          <input
            id="onb-postcode"
            type="text"
            value={postcode}
            onChange={(e) => setPostcode(e.target.value.toUpperCase())}
            className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              errors.postcode ? "border-red-300 bg-red-50" : "border-slate-300"
            }`}
            placeholder="e.g. WV2 2HH"
            maxLength={8}
          />
          {errors.postcode && (
            <p className="mt-1 text-xs text-red-600">{errors.postcode}</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ===========================================================================
// STEP 2 — Services
// ===========================================================================

function Step2Services({
  services,
  addService,
  removeService,
  updateServiceField,
  errors,
}: {
  services: ServiceDraft[];
  addService: () => void;
  removeService: (key: string) => void;
  updateServiceField: (
    key: string,
    field: "name" | "duration_minutes",
    value: string,
  ) => void;
  errors: Record<string, string>;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-slate-900">
        What services do you offer?
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Add at least one service that customers can book.
      </p>

      {errors.services && (
        <p className="mt-2 text-xs text-red-600">{errors.services}</p>
      )}

      <div className="mt-5 space-y-3">
        {services.map((svc, i) => (
          <div
            key={svc.key}
            className="flex flex-wrap items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:flex-nowrap"
          >
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-medium text-slate-600">
                Service name
              </label>
              <input
                type="text"
                value={svc.name}
                onChange={(e) =>
                  updateServiceField(svc.key, "name", e.target.value)
                }
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="e.g. Haircut"
              />
            </div>

            <div className="w-32 shrink-0">
              <label className="block text-xs font-medium text-slate-600">
                Duration (min)
              </label>
              <input
                type="number"
                min={1}
                value={svc.duration_minutes}
                onChange={(e) =>
                  updateServiceField(svc.key, "duration_minutes", e.target.value)
                }
                className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  errors[`duration_${i}`]
                    ? "border-red-300 bg-red-50"
                    : "border-slate-300"
                }`}
                placeholder="30"
              />
              {errors[`duration_${i}`] && (
                <p className="mt-1 text-xs text-red-600">
                  {errors[`duration_${i}`]}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => removeService(svc.key)}
              disabled={services.length <= 1}
              className="mt-5 shrink-0 rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Remove service"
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
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={addService}
        className="mt-4 inline-flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-indigo-300 hover:text-indigo-600"
      >
        + Add another service
      </button>
    </div>
  );
}

// ===========================================================================
// STEP 3 — Business Hours
// ===========================================================================

function Step3Hours({
  businessHours,
  timezone,
  setTimezone,
  toggleDay,
  updateDayTime,
  days,
}: {
  businessHours: Record<DayKey, DayHours>;
  timezone: string;
  setTimezone: (v: string) => void;
  toggleDay: (day: DayKey) => void;
  updateDayTime: (day: DayKey, field: "open" | "close", value: string) => void;
  days: { key: DayKey; label: string }[];
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-slate-900">
        When are you open?
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        The AI only books appointments during these hours.
      </p>

      {/* Timezone */}
      <div className="mt-5">
        <label
          htmlFor="onb-tz"
          className="block text-sm font-medium text-slate-700"
        >
          Timezone
        </label>
        <select
          id="onb-tz"
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:w-64"
        >
          {TIMEZONES.map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </select>
      </div>

      {/* Hours per day */}
      <div className="mt-5 space-y-3">
        {days.map((day) => {
          const hours = businessHours[day.key];
          return (
            <div
              key={day.key}
              className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 sm:flex-nowrap ${
                hours.enabled
                  ? "border-slate-200 bg-white"
                  : "border-slate-100 bg-slate-50"
              }`}
            >
              {/* Toggle */}
              <button
                type="button"
                onClick={() => toggleDay(day.key)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${
                  hours.enabled ? "bg-indigo-500" : "bg-slate-300"
                }`}
                role="switch"
                aria-checked={hours.enabled}
                aria-label={`Toggle ${day.label}`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform ${
                    hours.enabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>

              <span
                className={`w-28 text-sm font-medium shrink-0 ${
                  hours.enabled ? "text-slate-900" : "text-slate-400"
                }`}
              >
                {day.label}
              </span>

              {hours.enabled ? (
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={hours.open}
                    onChange={(e) =>
                      updateDayTime(day.key, "open", e.target.value)
                    }
                    className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    aria-label={`${day.label} opening time`}
                  />
                  <span className="text-sm text-slate-400">to</span>
                  <input
                    type="time"
                    value={hours.close}
                    onChange={(e) =>
                      updateDayTime(day.key, "close", e.target.value)
                    }
                    className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    aria-label={`${day.label} closing time`}
                  />
                </div>
              ) : (
                <span className="text-sm text-slate-400">Closed</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
