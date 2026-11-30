"use client";

import { useState } from "react";
import {
  Calendar,
  Check,
  Edit2,
  ExternalLink,
  MapPin,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { AppointmentType } from "@prisma/client";
import { CopyLinkButton } from "@/components/dashboard/copy-link-button";

const COLOR_SWATCHES = [
  "#2563EB", "#0F766E", "#7C3AED", "#DC2626", "#D97706",
  "#059669", "#0EA5E9", "#DB2777", "#65A30D", "#EA580C",
];

const DEFAULT_FORM = {
  title: "",
  description: "",
  durationMinutes: 30,
  meetingLocation: "",
  color: "#2563EB",
  isActive: true,
};

export function AppointmentsManager({
  initialTypes,
  username,
}: {
  initialTypes: AppointmentType[];
  username: string;
}) {
  const [types, setTypes] = useState(initialTypes);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AppointmentType | null>(null);
  const [form, setForm] = useState({ ...DEFAULT_FORM });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setForm({ ...DEFAULT_FORM });
    setError(null);
    setShowForm(true);
  }

  function openEdit(type: AppointmentType) {
    setEditing(type);
    setForm({
      title: type.title,
      description: type.description ?? "",
      durationMinutes: type.durationMinutes,
      meetingLocation: type.meetingLocation,
      color: type.color,
      isActive: type.isActive,
    });
    setError(null);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    setError(null);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...form,
        description: form.description || null,
      };

      if (editing) {
        const res = await fetch(`/api/appointments/${editing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) { setError(data.error?.message || "Failed to update."); return; }
        setTypes((prev) => prev.map((t) => t.id === editing.id ? data.appointmentType : t));
      } else {
        const res = await fetch("/api/appointments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) { setError(data.error?.message || "Failed to create."); return; }
        setTypes((prev) => [...prev, data.appointmentType]);
      }
      closeForm();
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(type: AppointmentType) {
    const res = await fetch(`/api/appointments/${type.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !type.isActive }),
    });
    if (res.ok) {
      const data = await res.json();
      setTypes((prev) => prev.map((t) => t.id === type.id ? data.appointmentType : t));
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this appointment type? This cannot be undone.")) return;
    setDeleting(id);
    try {
      const res = await fetch(`/api/appointments/${id}`, { method: "DELETE" });
      if (res.ok) {
        setTypes((prev) => prev.filter((t) => t.id !== id));
      } else {
        const data = await res.json();
        alert(data.error?.message || "Could not delete. It may have existing bookings.");
      }
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-950">Appointment Types</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Create and manage the sessions guests can book with you.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New type
        </button>
      </div>

      {types.length === 0 && !showForm && (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white py-16 text-center">
          <Calendar className="h-8 w-8 text-zinc-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-zinc-600 mb-1">No appointment types yet</p>
          <p className="text-xs text-zinc-400 mb-5">
            Create your first type so guests can book sessions with you.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create appointment type
          </button>
        </div>
      )}

      {types.length > 0 && (
        <div className="space-y-3">
          {types.map((type) => (
            <div
              key={type.id}
              className={`rounded-xl border bg-white p-5 flex items-start gap-4 transition-opacity ${
                type.isActive ? "border-zinc-200" : "border-zinc-100 opacity-60"
              }`}
            >
              <div
                className="mt-0.5 h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: type.color }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-zinc-950">
                    {type.title}
                  </span>
                  <span className="rounded-full border border-zinc-200 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
                    {type.durationMinutes} min
                  </span>
                  {!type.isActive && (
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
                      Inactive
                    </span>
                  )}
                </div>
                {type.description && (
                  <p className="mt-1 text-xs text-zinc-500 line-clamp-2">
                    {type.description}
                  </p>
                )}
                <div className="mt-2 flex items-center gap-1.5 text-xs text-zinc-400">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate">{type.meetingLocation}</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <CopyLinkButton
                    path={`/book/${username}`}
                    label="Copy booking link"
                  />
                  <a
                    href={`/book/${username}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 transition-colors"
                  >
                    Preview <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-2 mt-0.5">
                <button
                  type="button"
                  onClick={() => handleToggle(type)}
                  title={type.isActive ? "Deactivate" : "Activate"}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                    type.isActive
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      : "border-zinc-200 bg-zinc-50 text-zinc-500 hover:bg-zinc-100"
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(type)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50 transition-colors cursor-pointer"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(type.id)}
                  disabled={deleting === type.id}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-200 bg-white text-red-500 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Slide-in form panel */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-zinc-950/20"
            onClick={closeForm}
          />
          <aside className="relative z-10 w-full max-w-sm bg-white border-l border-zinc-200 h-full overflow-y-auto shadow-xl flex flex-col">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 sticky top-0 bg-white">
              <h2 className="text-sm font-semibold text-zinc-950">
                {editing ? "Edit appointment type" : "New appointment type"}
              </h2>
              <button
                type="button"
                onClick={closeForm}
                className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="mx-5 mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="flex-1 p-5 space-y-5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-700">Title</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Student Mentoring"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-700">
                  Description{" "}
                  <span className="font-normal text-zinc-400">(optional)</span>
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Brief overview of this session..."
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-700">
                  Duration (minutes)
                </label>
                <select
                  value={form.durationMinutes}
                  onChange={(e) => setForm((f) => ({ ...f, durationMinutes: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
                >
                  {[10, 15, 20, 30, 45, 60, 90, 120, 180, 240].map((m) => (
                    <option key={m} value={m}>{m} minutes</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-700">
                  Meeting location or link
                </label>
                <input
                  type="text"
                  value={form.meetingLocation}
                  onChange={(e) => setForm((f) => ({ ...f, meetingLocation: e.target.value }))}
                  placeholder="https://meet.google.com/... or Room 304"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-700">Color</label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, color: c }))}
                      className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${
                        form.color === c ? "ring-2 ring-offset-2 ring-zinc-950 scale-110" : ""
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  className="h-4 w-4 rounded border-zinc-300 cursor-pointer"
                />
                <label htmlFor="isActive" className="text-sm text-zinc-700 cursor-pointer">
                  Active (visible on booking page)
                </label>
              </div>

              <div className="border-t border-zinc-100 pt-4 flex gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Saving…" : editing ? "Save changes" : "Create type"}
                </button>
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-lg border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
