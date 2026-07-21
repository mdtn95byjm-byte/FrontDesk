import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@clerk/clerk-react";
import { getServices, saveService, updateService, deleteService } from "~/lib/api";
import type { Service } from "~/lib/db-helpers";
import type { DbError } from "~/lib/api";

export const Route = createFileRoute("/dashboard/services")({
  component: ServicesPage,
});

// ===========================================================================
// HELPERS
// ===========================================================================

function isDbError(result: unknown): result is DbError {
  return typeof result === "object" && result !== null && "code" in result && (result as DbError).code === "NO_DATABASE";
}

interface FormData {
  name: string;
  duration_minutes: number | "";
  price: number | ""; // in pence
}

const emptyForm = (): FormData => ({
  name: "",
  duration_minutes: "",
  price: "",
});

// ===========================================================================
// COMPONENT
// ===========================================================================

function ServicesPage() {
  const { userId } = useAuth();

  // --- list state ---
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbNotConnected, setDbNotConnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // --- form state ---
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // --- load services ---
  const loadServices = useCallback(async () => {
    if (!userId) return;
    try {
      const result = await getServices({ data: { clerkUserId: userId } });
      if (isDbError(result)) {
        setDbNotConnected(true);
        setServices([]);
      } else {
        setServices(result);
      }
    } catch {
      setErrorMsg("Failed to load services.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  // --- form helpers ---
  const openAddForm = () => {
    setEditingId(null);
    setForm(emptyForm());
    setValidationErrors({});
    setShowForm(true);
  };

  const openEditForm = (svc: Service) => {
    setEditingId(svc.id);
    setForm({
      name: svc.name,
      duration_minutes: svc.duration_minutes,
      price: svc.price ?? "",
    });
    setValidationErrors({});
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
    setValidationErrors({});
  };

  const updateField = (field: keyof FormData, value: string) => {
    if (field === "duration_minutes" || field === "price") {
      setForm((prev) => ({ ...prev, [field]: value === "" ? "" : Number(value) }));
    } else {
      setForm((prev) => ({ ...prev, [field]: value }));
    }
  };

  // --- validation ---
  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = "Service name is required";
    if (form.duration_minutes === "" || (form.duration_minutes as number) <= 0) {
      errs.duration_minutes = "Duration must be a positive number";
    }
    if (form.duration_minutes !== "" && !Number.isInteger(form.duration_minutes)) {
      errs.duration_minutes = "Duration must be a whole number of minutes";
    }
    if (form.price !== "" && (form.price as number) < 0) {
      errs.price = "Price cannot be negative";
    }
    setValidationErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // --- submit ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    if (!validate()) return;

    setSaving(true);
    try {
      const input = {
        name: form.name.trim(),
        duration_minutes: form.duration_minutes as number,
        price: form.price === "" ? null : (form.price as number),
      };

      let result;
      if (editingId) {
        result = await updateService({ data: { id: editingId, ...input } });
      } else {
        if (!userId) {
          setErrorMsg("You must be signed in.");
          setSaving(false);
          return;
        }
        result = await saveService({ data: { ...input, clerkUserId: userId } });
      }

      if (isDbError(result)) {
        setErrorMsg(result.error);
      } else {
        setSuccessMsg(editingId ? "Service updated." : "Service added.");
        closeForm();
        // refresh list (skip loading state to avoid flicker)
        if (userId) {
          const refreshed = await getServices({ data: { clerkUserId: userId } });
          if (!isDbError(refreshed)) setServices(refreshed);
        }
      }
    } catch {
      setErrorMsg("Failed to save service.");
    } finally {
      setSaving(false);
    }
  };

  // --- delete ---
  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this service? It will be hidden from bookings.")) return;

    setDeletingId(id);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const result = await deleteService({ data: { id } });
      if (isDbError(result)) {
        setErrorMsg(result.error);
      } else {
        setSuccessMsg("Service deleted.");
        if (userId) {
          const refreshed = await getServices({ data: { clerkUserId: userId } });
          if (!isDbError(refreshed)) setServices(refreshed);
        }
      }
    } catch {
      setErrorMsg("Failed to delete service.");
    } finally {
      setDeletingId(null);
    }
  };

  // --- format helpers ---
  const formatPrice = (pence: number | null): string => {
    if (pence === null || pence === undefined) return "—";
    return `£${(pence / 100).toFixed(2)}`;
  };

  const formatDuration = (mins: number): string => {
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}min` : `${h}h`;
  };

  // --- render: loading ---
  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-10">
        <div className="animate-pulse space-y-6">
          <div className="h-7 w-48 rounded bg-slate-200" />
          <div className="h-4 w-72 rounded bg-slate-200" />
          <div className="h-48 rounded-xl bg-slate-100" />
        </div>
      </div>
    );
  }

  // --- render: no database ---
  if (dbNotConnected) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="text-2xl font-bold text-slate-900">Services</h1>
        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-8 text-center">
          <span className="text-4xl">🔌</span>
          <h2 className="mt-4 text-lg font-semibold text-amber-800">Database not connected</h2>
          <p className="mt-2 text-sm text-amber-700">
            Connect Neon to enable persistence. Once connected, your services will be saved automatically.
          </p>
        </div>
      </div>
    );
  }

  // --- render: main ---
  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Services</h1>
          <p className="mt-1 text-sm text-slate-500">
            Define the services your AI receptionist can book for your customers.
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600"
          >
            + Add Service
          </button>
        )}
      </div>

      {/* Feedback */}
      {successMsg && (
        <div className="mt-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          ✅ {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          ❌ {errorMsg}
        </div>
      )}

      {/* Add / Edit form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          noValidate
        >
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? "Edit Service" : "Add Service"}
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {/* Name */}
            <div>
              <label htmlFor="svc-name" className="block text-sm font-medium text-slate-700">
                Name <span className="text-red-500">*</span>
              </label>
              <input
                id="svc-name"
                type="text"
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  validationErrors.name ? "border-red-300 bg-red-50" : "border-slate-300"
                }`}
                placeholder="e.g. Haircut"
              />
              {validationErrors.name && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.name}</p>
              )}
            </div>

            {/* Duration */}
            <div>
              <label htmlFor="svc-duration" className="block text-sm font-medium text-slate-700">
                Duration (minutes) <span className="text-red-500">*</span>
              </label>
              <input
                id="svc-duration"
                type="number"
                min={1}
                value={form.duration_minutes}
                onChange={(e) => updateField("duration_minutes", e.target.value)}
                className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  validationErrors.duration_minutes ? "border-red-300 bg-red-50" : "border-slate-300"
                }`}
                placeholder="30"
              />
              {validationErrors.duration_minutes && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.duration_minutes}</p>
              )}
            </div>

            {/* Price */}
            <div>
              <label htmlFor="svc-price" className="block text-sm font-medium text-slate-700">
                Price in £ <span className="text-slate-400">(optional)</span>
              </label>
              <input
                id="svc-price"
                type="number"
                min={0}
                step="0.01"
                value={form.price === "" ? "" : ((form.price as number) / 100).toFixed(2)}
                onChange={(e) => {
                  const pounds = parseFloat(e.target.value);
                  if (e.target.value === "") {
                    updateField("price", "");
                  } else if (!isNaN(pounds)) {
                    updateField("price", String(Math.round(pounds * 100)));
                  }
                }}
                className={`mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  validationErrors.price ? "border-red-300 bg-red-50" : "border-slate-300"
                }`}
                placeholder="0.00"
              />
              {validationErrors.price && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.price}</p>
              )}
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Saving...
                </>
              ) : editingId ? (
                "Update Service"
              ) : (
                "Add Service"
              )}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Service list */}
      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {services.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <span className="text-4xl">🔧</span>
            <h2 className="mt-4 text-lg font-semibold text-slate-700">No services yet</h2>
            <p className="mt-2 max-w-md text-sm text-slate-500">
              Create your first service so your AI receptionist knows what to offer your customers.
            </p>
            {!showForm && (
              <button
                type="button"
                onClick={openAddForm}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600"
              >
                + Add your first service
              </button>
            )}
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-6 py-3 font-medium text-slate-600">Name</th>
                <th className="px-6 py-3 font-medium text-slate-600">Duration</th>
                <th className="px-6 py-3 font-medium text-slate-600">Price</th>
                <th className="px-6 py-3 text-right font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {services.map((svc) => (
                <tr key={svc.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-3 font-medium text-slate-900">{svc.name}</td>
                  <td className="px-6 py-3 text-slate-600">{formatDuration(svc.duration_minutes)}</td>
                  <td className="px-6 py-3 text-slate-600">{formatPrice(svc.price)}</td>
                  <td className="px-6 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditForm(svc)}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-indigo-600"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(svc.id)}
                        disabled={deletingId === svc.id}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-500 transition-colors hover:bg-red-50 disabled:opacity-50"
                      >
                        {deletingId === svc.id ? "..." : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
