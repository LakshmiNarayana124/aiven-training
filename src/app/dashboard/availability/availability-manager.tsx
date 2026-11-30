"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { WEEKDAY_NAMES } from "@/shared/utils/time";

type AvailabilityRule = {
  id: string;
  dayOfWeek: number;
  isEnabled: boolean;
  startTime: string;
  endTime: string;
};

type AvailabilityBreak = {
  id: string;
  dayOfWeek: number | null;
  startTime: string;
  endTime: string;
  label: string | null;
};

type UnavailableDate = {
  id: string;
  date: string;
  reason: string | null;
};

interface Config {
  profile: {
    timezone: string;
    defaultDurationMinutes: number;
    bufferMinutes: number;
    minNoticeMinutes: number;
    maxAdvanceDays: number;
  } | null;
  rules: AvailabilityRule[];
  breaks: AvailabilityBreak[];
  unavailableDates: UnavailableDate[];
}

export function AvailabilityManager({
  profile,
  config,
}: {
  profile: {
    timezone: string;
    defaultDurationMinutes: number;
    bufferMinutes: number;
    minNoticeMinutes: number;
    maxAdvanceDays: number;
  };
  config: Config;
}) {
  const sortedRules = [...config.rules].sort((a, b) => a.dayOfWeek - b.dayOfWeek);

  const [rules, setRules] = useState(
    sortedRules.length > 0
      ? sortedRules
      : WEEKDAY_NAMES.map((_, i) => ({
          id: `temp-${i}`,
          dayOfWeek: i,
          isEnabled: i >= 1 && i <= 5,
          startTime: "09:00",
          endTime: "17:00",
        }))
  );

  const [policy, setPolicy] = useState({
    defaultDurationMinutes: profile.defaultDurationMinutes,
    bufferMinutes: profile.bufferMinutes,
    minNoticeMinutes: profile.minNoticeMinutes,
    maxAdvanceDays: profile.maxAdvanceDays,
  });

  const [breaks, setBreaks] = useState<AvailabilityBreak[]>(config.breaks);
  const [unavailableDates, setUnavailableDates] = useState<UnavailableDate[]>(config.unavailableDates);

  const [savingRules, setSavingRules] = useState(false);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [rulesSaved, setRulesSaved] = useState(false);

  const [newBreak, setNewBreak] = useState({ dayOfWeek: "", startTime: "12:00", endTime: "13:00", label: "" });
  const [addingBreak, setAddingBreak] = useState(false);

  const [newDate, setNewDate] = useState({ date: "", reason: "" });
  const [addingDate, setAddingDate] = useState(false);

  async function saveRules() {
    setSavingRules(true);
    setRulesError(null);
    setRulesSaved(false);
    try {
      const res = await fetch("/api/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rules: rules.map((r) => ({
            dayOfWeek: r.dayOfWeek,
            isEnabled: r.isEnabled,
            startTime: r.startTime,
            endTime: r.endTime,
          })),
          ...policy,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setRulesError(data.error?.message || "Failed to save availability.");
      } else {
        setRulesSaved(true);
        setTimeout(() => setRulesSaved(false), 3000);
      }
    } finally {
      setSavingRules(false);
    }
  }

  async function addBreak() {
    setAddingBreak(true);
    try {
      const res = await fetch("/api/availability/breaks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayOfWeek: newBreak.dayOfWeek === "" ? null : Number(newBreak.dayOfWeek),
          startTime: newBreak.startTime,
          endTime: newBreak.endTime,
          label: newBreak.label || null,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setBreaks((b) => [...b, data.breakPeriod]);
        setNewBreak({ dayOfWeek: "", startTime: "12:00", endTime: "13:00", label: "" });
      }
    } finally {
      setAddingBreak(false);
    }
  }

  async function removeBreak(id: string) {
    const res = await fetch(`/api/availability/breaks/${id}`, { method: "DELETE" });
    if (res.ok) setBreaks((b) => b.filter((br) => br.id !== id));
  }

  async function addUnavailableDate() {
    if (!newDate.date) return;
    setAddingDate(true);
    try {
      const res = await fetch("/api/availability/unavailable-dates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: newDate.date, reason: newDate.reason || null }),
      });
      if (res.ok) {
        const data = await res.json();
        setUnavailableDates((d) => [...d, data.unavailableDate]);
        setNewDate({ date: "", reason: "" });
      }
    } finally {
      setAddingDate(false);
    }
  }

  async function removeUnavailableDate(id: string) {
    const res = await fetch(`/api/availability/unavailable-dates/${id}`, { method: "DELETE" });
    if (res.ok) setUnavailableDates((d) => d.filter((ud) => ud.id !== id));
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-bold text-zinc-950">Availability</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Configure when guests can book appointments with you ({profile.timezone}).
        </p>
      </div>

      {/* Working hours */}
      <section className="rounded-xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-zinc-950">Working hours</h2>
        </div>
        <div className="p-5 space-y-3">
          {rules.map((rule, idx) => (
            <div key={rule.dayOfWeek} className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
              <button
                type="button"
                onClick={() => setRules((rs) => rs.map((r, i) => i === idx ? { ...r, isEnabled: !r.isEnabled } : r))}
                className={`w-24 shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium text-left transition-colors cursor-pointer ${
                  rule.isEnabled
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300"
                }`}
              >
                {WEEKDAY_NAMES[rule.dayOfWeek]}
              </button>
              {rule.isEnabled ? (
                <>
                  <input
                    type="time"
                    value={rule.startTime}
                    onChange={(e) => setRules((rs) => rs.map((r, i) => i === idx ? { ...r, startTime: e.target.value } : r))}
                    className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 cursor-pointer"
                  />
                  <span className="text-xs text-zinc-400">to</span>
                  <input
                    type="time"
                    value={rule.endTime}
                    onChange={(e) => setRules((rs) => rs.map((r, i) => i === idx ? { ...r, endTime: e.target.value } : r))}
                    className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 cursor-pointer"
                  />
                </>
              ) : (
                <span className="text-xs text-zinc-400">Unavailable</span>
              )}
            </div>
          ))}
        </div>

        {/* Scheduling policy */}
        <div className="border-t border-zinc-100 p-5 grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-700">Buffer between appointments (min)</label>
            <input
              type="number"
              min={0}
              max={120}
              value={policy.bufferMinutes}
              onChange={(e) => setPolicy((p) => ({ ...p, bufferMinutes: Number(e.target.value) }))}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-700">Minimum advance notice (min)</label>
            <input
              type="number"
              min={0}
              value={policy.minNoticeMinutes}
              onChange={(e) => setPolicy((p) => ({ ...p, minNoticeMinutes: Number(e.target.value) }))}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-700">Maximum advance booking window (days)</label>
            <input
              type="number"
              min={1}
              max={365}
              value={policy.maxAdvanceDays}
              onChange={(e) => setPolicy((p) => ({ ...p, maxAdvanceDays: Number(e.target.value) }))}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-700">Default session duration (min)</label>
            <input
              type="number"
              min={10}
              max={240}
              value={policy.defaultDurationMinutes}
              onChange={(e) => setPolicy((p) => ({ ...p, defaultDurationMinutes: Number(e.target.value) }))}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
            />
          </div>
        </div>

        {rulesError && (
          <div className="mx-5 mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {rulesError}
          </div>
        )}

        <div className="border-t border-zinc-100 px-5 py-4 flex items-center justify-between">
          {rulesSaved && (
            <span className="text-xs text-emerald-600 font-medium">✓ Saved successfully</span>
          )}
          <div className="ml-auto">
            <button
              type="button"
              onClick={saveRules}
              disabled={savingRules}
              className="rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {savingRules ? "Saving…" : "Save working hours"}
            </button>
          </div>
        </div>
      </section>

      {/* Breaks */}
      <section className="rounded-xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-zinc-950">Break periods</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Time blocks when you&apos;re unavailable (e.g. lunch).
          </p>
        </div>

        {breaks.length === 0 && (
          <p className="px-5 py-4 text-sm text-zinc-400">No break periods configured.</p>
        )}
        {breaks.length > 0 && (
          <ul className="divide-y divide-zinc-100">
            {breaks.map((br) => (
              <li key={br.id} className="flex items-center gap-3 px-5 py-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-zinc-800">
                    {br.label || "Break"}{" "}
                    <span className="text-xs text-zinc-400 font-normal">
                      {br.startTime}–{br.endTime}
                      {br.dayOfWeek !== null ? ` · ${WEEKDAY_NAMES[br.dayOfWeek]}` : " · Every enabled day"}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeBreak(br.id)}
                  className="text-red-400 hover:text-red-600 p-1 rounded cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="border-t border-zinc-100 p-5">
          <p className="text-xs font-medium text-zinc-700 mb-3">Add break period</p>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="time"
              value={newBreak.startTime}
              onChange={(e) => setNewBreak((b) => ({ ...b, startTime: e.target.value }))}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400"
            />
            <span className="text-xs text-zinc-400">to</span>
            <input
              type="time"
              value={newBreak.endTime}
              onChange={(e) => setNewBreak((b) => ({ ...b, endTime: e.target.value }))}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400"
            />
            <select
              value={newBreak.dayOfWeek}
              onChange={(e) => setNewBreak((b) => ({ ...b, dayOfWeek: e.target.value }))}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400"
            >
              <option value="">Every enabled day</option>
              {WEEKDAY_NAMES.map((d, i) => (
                <option key={i} value={i}>{d}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Label (e.g. Lunch)"
              value={newBreak.label}
              onChange={(e) => setNewBreak((b) => ({ ...b, label: e.target.value }))}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400 w-36"
            />
            <button
              type="button"
              onClick={addBreak}
              disabled={addingBreak}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>
        </div>
      </section>

      {/* Unavailable dates */}
      <section className="rounded-xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-zinc-950">Unavailable dates</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Mark specific dates when you&apos;re not available (holidays, conferences).
          </p>
        </div>

        {unavailableDates.length === 0 && (
          <p className="px-5 py-4 text-sm text-zinc-400">No unavailable dates set.</p>
        )}
        {unavailableDates.length > 0 && (
          <ul className="divide-y divide-zinc-100">
            {unavailableDates.map((ud) => (
              <li key={ud.id} className="flex items-center gap-3 px-5 py-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-zinc-800">
                    {ud.date}{" "}
                    {ud.reason && (
                      <span className="text-xs text-zinc-400 font-normal">· {ud.reason}</span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeUnavailableDate(ud.id)}
                  className="text-red-400 hover:text-red-600 p-1 rounded cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="border-t border-zinc-100 p-5">
          <p className="text-xs font-medium text-zinc-700 mb-3">Block a date</p>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="date"
              value={newDate.date}
              onChange={(e) => setNewDate((d) => ({ ...d, date: e.target.value }))}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400"
            />
            <input
              type="text"
              placeholder="Reason (optional)"
              value={newDate.reason}
              onChange={(e) => setNewDate((d) => ({ ...d, reason: e.target.value }))}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400 w-48"
            />
            <button
              type="button"
              onClick={addUnavailableDate}
              disabled={addingDate || !newDate.date}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Block date
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
