"use client";

import { useState } from "react";
import { UserCircle } from "lucide-react";
import { COMMON_TIMEZONES } from "@/shared/utils/time";
import type { AuthenticatedHost } from "@/modules/auth";

export function ProfileForm({ host }: { host: AuthenticatedHost }) {
  const [form, setForm] = useState({
    fullName: host.profile.fullName,
    username: host.profile.username,
    profileImage: host.profile.profileImage ?? "",
    bio: host.profile.bio ?? "",
    timezone: host.profile.timezone,
  });

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          profileImage: form.profileImage || null,
          bio: form.bio || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message || "Failed to update profile.");
      } else {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <h1 className="text-xl font-bold text-zinc-950">Profile</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage your public booking page information.
        </p>
      </div>

      {/* Avatar preview */}
      <div className="flex items-center gap-4">
        {form.profileImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={form.profileImage}
            alt={form.fullName}
            className="h-16 w-16 rounded-full object-cover border border-zinc-200"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
        ) : (
          <div className="h-16 w-16 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-400">
            <UserCircle className="h-8 w-8" />
          </div>
        )}
        <div>
          <p className="text-sm font-medium text-zinc-950">{form.fullName}</p>
          <p className="text-xs text-zinc-400 font-mono">/book/{form.username}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Full name">
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              className={cls()}
              required
            />
          </Field>
          <Field label="Email address">
            <input
              type="email"
              value={host.email}
              className={`${cls()} bg-zinc-50 cursor-not-allowed`}
              readOnly
              disabled
            />
          </Field>
        </div>

        <Field label="Booking username" hint={`Public link: /book/${form.username}`}>
          <input
            type="text"
            value={form.username}
            onChange={(e) =>
              setForm((f) => ({ ...f, username: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))
            }
            className={cls()}
            required
          />
        </Field>

        <Field label="Profile image URL" hint="HTTPS link to your avatar image">
          <input
            type="url"
            value={form.profileImage}
            onChange={(e) => setForm((f) => ({ ...f, profileImage: e.target.value }))}
            placeholder="https://example.com/avatar.jpg"
            className={cls()}
          />
        </Field>

        <Field label="Bio" hint="Shown on your public booking page">
          <textarea
            rows={4}
            value={form.bio}
            onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
            placeholder="Tell guests a bit about yourself and the sessions you offer…"
            className={`${cls()} resize-none`}
            maxLength={500}
          />
          <p className="text-right text-xs text-zinc-400">{form.bio.length}/500</p>
        </Field>

        <Field label="Time zone">
          <select
            value={form.timezone}
            onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
            className={cls()}
          >
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>{tz}</option>
            ))}
          </select>
        </Field>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Saving…" : "Save profile"}
          </button>
          {saved && (
            <span className="text-sm text-emerald-600 font-medium">✓ Profile saved</span>
          )}
        </div>
      </form>
    </div>
  );
}

function cls() {
  return "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 transition-colors";
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-zinc-700">{label}</label>
      {children}
      {hint && <p className="text-xs text-zinc-400">{hint}</p>}
    </div>
  );
}
