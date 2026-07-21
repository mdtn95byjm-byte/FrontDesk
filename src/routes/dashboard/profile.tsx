import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@clerk/clerk-react";
import { getBusinessProfile, saveBusinessProfile } from "~/lib/api";
import type { BusinessVertical, Business, DayHours } from "~/lib/db-helpers";
import type { DbError } from "~/lib/api";

export const Route = createFileRoute("/dashboard/profile")({
  component: ProfilePage,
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

type DayKey = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

const DAYS: { key: DayKey; label: string }[] = [
  { key: "monday", label: "Monday" },
  { key: "tuesday", label: "Tuesday" },
  { key: "wednesday", label: "Wednesday" },
  { key: "thursday", label: "Thursday" },
  { key: "friday", label: "Friday" },
  { key: "saturday", label: "Saturday" },
  { key: "sunday", label: "Sunday" },
];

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

// ===========================================================================
// HELPERS
// ===========================================================================

function isDbError(result: unknown): result is DbError {
  return typeof result === "object" && result !== null && "code" in result && (result as DbError).code === "NO_DATABASE";
}

// ===========================================================================
// COMPONENT
// ===========================================================================

function ProfilePage() {
  const { userId } = useAuth();

  // --- state ---
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dbNotConnected, setDbNotConnected] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  // form fields
  const [name, setName] = useState("");
  const [vertical, setVertical] = useState<BusinessVertical>("barber");
  const [customVertical, setCustomVertical] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [email, setEmail] = useState("");
  const [postcode, setPostcode] = useState("");
  const [timezone, setTimezone] = useState("Europe/London");
  const [businessHours, setBusinessHours] = useState<Record<DayKey, DayHours>>(defaultBusinessHours());

  // --- load existing profile on mount ---
  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!userId) return;
      try {
        const result = await getBusinessProfile({ data: { clerkUserId: userId } });
        if (cancelled) return;

        if (isDbError(result)) {
          setDbNotConnected(true);
          setLoading(false);
          return;
        }

        if (result) {
          const biz = result as Business;
          setName(biz.name || "");

          const knownVerticals = ["barber", "dentist", "garage", "estate_agent", "gym"];
          if (knownVerticals.includes(biz.vertical)) {
            setVertical(biz.vertical as BusinessVertical);
            setCustomVertical("");
          } else if (biz.vertical) {
            setVertical("other" as BusinessVertical);
            setCustomVertical(biz.vertical);
          } else {
            setVertical("barber");
            setCustomVertical("");
          }

          setPhoneNumber(biz.phone_number || "");
          setWhatsappNumber(biz.whatsapp_number || "");
          setEmail(biz.email || "");
          setPostcode(biz.postcode || "");
          setTimezone(biz.timezone || "Europe/London");

          if (biz.business_hours && typeof biz.business_hours === "object") {
            const hours = { ...defaultBusinessHours() };
            for (const day of DAYS) {
              const saved = (biz.business_hours as Record<string, unknown>)[day.key];
              if (saved && typeof saved === "object") {
                const s = saved as Record<string, unknown>;
                hours[day.key] = {
                  open: typeof s.open === "string" ? s.open : "09:00",
                  close: typeof s.close === "string" ? s.close : "17:00",
                  enabled: typeof s.enabled === "boolean" ? s.enabled : false,
                };
              }
            }
            setBusinessHours(hours);
          }
        }
      } catch {
        if (!cancelled) setErrorMsg("Failed to load profile. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [userId]);

  // --- day toggle ---
  const toggleDay = useCallback((day: DayKey) => {
    setBusinessHours((prev) => ({
      ...prev,
      [day]: { ...prev[day], enabled: !prev[day].enabled },
    }));
  }, []);

  const updateDayTime = useCallback((day: DayKey, field: "open" | "close", value: string) => {
    setBusinessHours((prev) => ({
      ...prev,
      [day]: { ...prev[day], [field]: value },
    }));
  }, []);

  // --- validation ---
  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!name.trim()) {
      errs.name = "Business name is required";
    }
    if (vertical === ("other" as BusinessVertical) && !customVertical.trim()) {
      errs.customVertical = "Please specify your business type";
    }
    if (!phoneNumber.trim()) {
      errs.phoneNumber = "Phone number is required";
    } else if (!/^(\+44|0)\d{9,10}$/.test(phoneNumber.replace(/\s/g, ""))) {
      errs.phoneNumber = "Enter a valid UK phone number (e.g. +44 20 1234 5678)";
    }
    if (whatsappNumber.trim() && !/^(\+44|0)\d{9,10}$/.test(whatsappNumber.replace(/\s/g, ""))) {
      errs.whatsappNumber = "Enter a valid UK phone number";
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Enter a valid email address";
    }
    if (postcode.trim() && !/^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i.test(postcode.trim())) {
      errs.postcode = "Enter a valid UK postcode (e.g. WV2 2HH)";
    }

    // at least one day must be enabled
    const anyEnabled = Object.values(businessHours).some((d) => d.enabled);
    if (!anyEnabled) {
      errs.businessHours = "At least one day must be enabled";
    }

    // each enabled day must have open < close
    for (const day of DAYS) {
      const d = businessHours[day.key];
      if (d.enabled && d.open >= d.close) {
        errs[`hours_${day.key}`] = `${day.label}: opening time must be before closing time`;
      }
    }

    setValidationErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // --- submit ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");

    if (!validate()) return;

    setSaving(true);
    try {
      if (!userId) {
        setErrorMsg("You must be signed in to save your profile.");
        setSaving(false);
        return;
      }
      const effectiveVertical =
        vertical === ("other" as BusinessVertical) ? customVertical.trim() : vertical;

      const result = await saveBusinessProfile({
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

      if (isDbError(result)) {
        setDbNotConnected(true);
        setErrorMsg(result.error);
      } else {
        setSuccessMsg("Profile saved successfully.");
      }
    } catch {
      setErrorMsg("Failed to save profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // --- render: loading ---
  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-10">
        <div className="animate-pulse space-y-6">
          <div className="h-7 w-48 rounded bg-slate-200" />
          <div className="h-4 w-72 rounded bg-slate-200" />
          <div className="h-64 rounded-xl bg-slate-100" />
        </div>
      </div>
    );
  }

  // --- render: no database ---
  if (dbNotConnected) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="text-2xl font-bold text-slate-900">Business Profile</h1>
        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-8 text-center">
          <span className="text-4xl">🔌</span>
          <h2 className="mt-4 text-lg font-semibold text-amber-800">Database not connected</h2>
          <p className="mt-2 text-sm text-amber-700">
            Connect Neon to enable persistence. Once connected, your business profile will be saved automatically.
          </p>
        </div>
      </div>
    );
  }

  // --- render: form ---
  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-bold text-slate-900">Business Profile</h1>
      <p className="mt-1 text-sm text-slate-500">
        Manage how your business appears to your AI receptionist and your customers.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-8" noValidate>
        {/* Basic info card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">Business Details</h2>
          <p className="mt-1 text-sm text-slate-500">Basic information about your business.</p>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {/* Name */}
            <div className="sm:col-span-2">
              <label htmlFor="name" className="block text-sm font-medium text-slate-700">
                Business name <span className="text-red-500">*</span>
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  validationErrors.name ? "border-red-300 bg-red-50" : "border-slate-300"
                }`}
                placeholder="e.g. Tony's Barbers"
              />
              {validationErrors.name && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.name}</p>
              )}
            </div>

            {/* Vertical */}
            <div>
              <label htmlFor="vertical" className="block text-sm font-medium text-slate-700">
                Vertical <span className="text-red-500">*</span>
              </label>
              <select
                id="vertical"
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
                    htmlFor="custom-vertical"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Specify your business type{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="custom-vertical"
                    type="text"
                    value={customVertical}
                    onChange={(e) => setCustomVertical(e.target.value)}
                    className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      validationErrors.customVertical
                        ? "border-red-300 bg-red-50"
                        : "border-slate-300"
                    }`}
                    placeholder="e.g. Florist, Plumber, Accountant..."
                  />
                  {validationErrors.customVertical && (
                    <p className="mt-1 text-xs text-red-600">
                      {validationErrors.customVertical}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Timezone */}
            <div>
              <label htmlFor="timezone" className="block text-sm font-medium text-slate-700">
                Timezone
              </label>
              <select
                id="timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>

            {/* Phone */}
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-slate-700">
                Phone number <span className="text-red-500">*</span>
              </label>
              <input
                id="phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  validationErrors.phoneNumber ? "border-red-300 bg-red-50" : "border-slate-300"
                }`}
                placeholder="+44 20 1234 5678"
              />
              {validationErrors.phoneNumber && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.phoneNumber}</p>
              )}
            </div>

            {/* WhatsApp */}
            <div>
              <label htmlFor="whatsapp" className="block text-sm font-medium text-slate-700">
                WhatsApp number <span className="text-slate-400">(optional)</span>
              </label>
              <input
                id="whatsapp"
                type="tel"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  validationErrors.whatsappNumber ? "border-red-300 bg-red-50" : "border-slate-300"
                }`}
                placeholder="+44 20 1234 5678"
              />
              {validationErrors.whatsappNumber && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.whatsappNumber}</p>
              )}
            </div>

            {/* Email */}
            <div className="sm:col-span-2">
              <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                Email <span className="text-slate-400">(optional)</span>
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  validationErrors.email ? "border-red-300 bg-red-50" : "border-slate-300"
                }`}
                placeholder="hello@tonysbarbers.co.uk"
              />
              {validationErrors.email && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.email}</p>
              )}
            </div>

            {/* Postcode */}
            <div>
              <label htmlFor="postcode" className="block text-sm font-medium text-slate-700">
                Postcode <span className="text-slate-400">(optional)</span>
              </label>
              <input
                id="postcode"
                type="text"
                value={postcode}
                onChange={(e) => setPostcode(e.target.value.toUpperCase())}
                className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  validationErrors.postcode ? "border-red-300 bg-red-50" : "border-slate-300"
                }`}
                placeholder="e.g. WV2 2HH"
                maxLength={8}
              />
              {validationErrors.postcode && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.postcode}</p>
              )}
            </div>
          </div>
        </div>

        {/* Business hours card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">Business Hours</h2>
          <p className="mt-1 text-sm text-slate-500">
            Set when your business is open for appointments each day.
          </p>
          {validationErrors.businessHours && (
            <p className="mt-2 text-xs text-red-600">{validationErrors.businessHours}</p>
          )}

          <div className="mt-6 space-y-3">
            {DAYS.map((day) => {
              const hours = businessHours[day.key];
              const dayErr = validationErrors[`hours_${day.key}`];
              return (
                <div
                  key={day.key}
                  className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 sm:flex-nowrap ${
                    hours.enabled ? "border-slate-200 bg-white" : "border-slate-100 bg-slate-50"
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

                  {/* Day label */}
                  <span
                    className={`w-28 text-sm font-medium shrink-0 ${
                      hours.enabled ? "text-slate-900" : "text-slate-400"
                    }`}
                  >
                    {day.label}
                  </span>

                  {/* Time inputs */}
                  {hours.enabled ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={hours.open}
                        onChange={(e) => updateDayTime(day.key, "open", e.target.value)}
                        className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        aria-label={`${day.label} opening time`}
                      />
                      <span className="text-sm text-slate-400">to</span>
                      <input
                        type="time"
                        value={hours.close}
                        onChange={(e) => updateDayTime(day.key, "close", e.target.value)}
                        className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        aria-label={`${day.label} closing time`}
                      />
                    </div>
                  ) : (
                    <span className="text-sm text-slate-400">Closed</span>
                  )}

                  {dayErr && (
                    <span className="text-xs text-red-600 sm:ml-auto">{dayErr}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Feedback messages */}
        {successMsg && (
          <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            ✅ {successMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            ❌ {errorMsg}
          </div>
        )}

        {/* Submit */}
        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Saving...
              </>
            ) : (
              "Save Profile"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
