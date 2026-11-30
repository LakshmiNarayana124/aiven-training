"use client";

import { useState } from "react";

export function SettingsForm() {
  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passkeySaving, setPasskeySaving] = useState(false);
  const [passkeyMessage, setPasskeyMessage] = useState<string | null>(null);

  async function addPasskey() {
    setPasskeySaving(true); setPasskeyMessage(null);
    try {
      const options = await fetch("/api/auth/passkeys/register/options", { method: "POST" });
      if (!options.ok) throw new Error("Could not start passkey setup.");
      const { startRegistration } = await import("@simplewebauthn/browser");
      const credential = await startRegistration({ optionsJSON: await options.json() });
      const verified = await fetch("/api/auth/passkeys/register/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ response: credential, name: "My passkey" }) });
      if (!verified.ok) throw new Error("Passkey setup could not be verified.");
      setPasskeyMessage("Passkey added successfully.");
    } catch (err) { setPasskeyMessage(err instanceof Error ? err.message : "Passkey setup failed."); }
    finally { setPasskeySaving(false); }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/auth/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: form.currentPassword,
          newPassword: form.newPassword,
        }),
      });
      if (res.ok) {
        setSaved(true);
        setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setTimeout(() => setSaved(false), 3000);
      } else {
        const data = await res.json();
        setError(data.error?.message || "Failed to change password.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl space-y-8">
      <div>
        <h1 className="text-xl font-bold text-zinc-950">Settings</h1>
        <p className="mt-1 text-sm text-zinc-500">Manage your account security.</p>
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-zinc-950 mb-5">Change password</h2>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-700">Current password</label>
            <input
              type="password"
              value={form.currentPassword}
              onChange={(e) => setForm((f) => ({ ...f, currentPassword: e.target.value }))}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-700">New password</label>
            <input
              type="password"
              value={form.newPassword}
              onChange={(e) => setForm((f) => ({ ...f, newPassword: e.target.value }))}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
              required
              minLength={8}
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-700">Confirm new password</label>
            <input
              type="password"
              value={form.confirmPassword}
              onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
              required
              minLength={8}
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Updating…" : "Update password"}
            </button>
            {saved && (
              <span className="text-sm text-emerald-600 font-medium">✓ Password updated</span>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-zinc-950">Passkeys</h2>
        <p className="mt-1 text-sm text-zinc-500">Use your device biometrics or screen lock for phishing-resistant sign-in.</p>
        <button type="button" onClick={addPasskey} disabled={passkeySaving} className="mt-4 rounded-lg border border-zinc-200 px-4 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-60">
          {passkeySaving ? "Setting up…" : "Add a passkey"}
        </button>
        {passkeyMessage && <p className="mt-3 text-sm text-zinc-600">{passkeyMessage}</p>}
      </section>
    </div>
  );
}
