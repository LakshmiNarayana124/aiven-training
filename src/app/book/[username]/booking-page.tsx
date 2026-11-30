"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  MapPin,
  UserCircle,
} from "lucide-react";
import { DateTime } from "luxon";
import { BrandLogo } from "@/components/brand-logo";
import type { PublicHostProfile } from "@/modules/users";

type AppointmentType = {
  id: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  meetingLocation: string;
  color: string;
};

type Slot = {
  startTimeUtc: string;
  endTimeUtc: string;
  time24HostTz: string;
  labelHostTz: string;
};

type Step = "type" | "date" | "time" | "details" | "confirm";

export function BookingPage({
  host,
  appointmentTypes,
}: {
  host: PublicHostProfile;
  appointmentTypes: AppointmentType[];
}) {
  const router = useRouter();
  const guestTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  const [step, setStep] = useState<Step>("type");
  const [selectedType, setSelectedType] = useState<AppointmentType | null>(null);
  const [currentMonth, setCurrentMonth] = useState(() =>
    DateTime.now().setZone(host.timezone).startOf("month")
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [form, setForm] = useState({ name: "", email: "", notes: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function loadSlots(date: string) {
    if (!selectedType) return;
    setSlotsLoading(true);
    setSlotsError(null);
    setSlots([]);
    try {
      const res = await fetch(
        `/api/public/hosts/${host.username}/availability?date=${date}&appointmentTypeId=${selectedType.id}`
      );
      const data = await res.json();
      if (res.ok) {
        setSlots(data.availability.slots ?? []);
        if ((data.availability.slots ?? []).length === 0) {
          setSlotsError(
            data.availability.unavailableReason || "No available slots on this date."
          );
        }
      } else {
        setSlotsError(data.error?.message || "Could not load slots.");
      }
    } finally {
      setSlotsLoading(false);
    }
  }

  function handleDateSelect(dateStr: string) {
    setSelectedDate(dateStr);
    setSelectedSlot(null);
    loadSlots(dateStr);
    setStep("time");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot || !selectedType) return;
    setSubmitting(true);
    setSubmitError(null);
    const idempotencyKey = uuidv4();
    try {
      const res = await fetch(`/api/public/hosts/${host.username}/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          appointmentTypeId: selectedType.id,
          startTime: selectedSlot.startTimeUtc,
          guestName: form.name,
          guestEmail: form.email,
          guestNotes: form.notes || null,
          guestTimezone: guestTz,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        router.push(`/book/${host.username}/confirmed?ref=${data.booking.bookingReference}`);
      } else {
        setSubmitError(data.error?.message || "Could not confirm booking. Please try again.");
        setStep("time");
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Build calendar days
  const daysInMonth = currentMonth.daysInMonth!;
  const firstDayOfWeek = currentMonth.weekday % 7; // 0=Sun
  const today = DateTime.now().setZone(host.timezone).startOf("day");
  const maxDate = today.plus({ days: host.maxAdvanceDays });

  function calendarDays() {
    const days: (number | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) days.push(d);
    return days;
  }

  function getDateStr(day: number) {
    return currentMonth.set({ day }).toFormat("yyyy-MM-dd");
  }

  function isDayDisabled(day: number) {
    const dt = currentMonth.set({ day });
    return dt < today || dt > maxDate;
  }

  if (appointmentTypes.length === 0) {
    return (
      <div className="min-h-screen bg-[#fafafa] flex flex-col items-center justify-center px-4 text-center">
        <BrandLogo />
        <div className="mt-8 rounded-xl border border-zinc-200 bg-white p-10 max-w-sm w-full">
          <Calendar className="h-8 w-8 text-zinc-300 mx-auto mb-4" />
          <p className="text-sm font-semibold text-zinc-700">No sessions available</p>
          <p className="text-xs text-zinc-400 mt-1">
            {host.fullName} hasn&apos;t published any appointment types yet.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fafafa]">
      {/* Top bar */}
      <header className="border-b border-zinc-200 bg-white px-4 py-4">
        <div className="mx-auto max-w-4xl flex items-center justify-between">
          <BrandLogo />
          {step !== "type" && (
            <button
              type="button"
              onClick={() => {
                if (step === "time" || step === "date") { setStep("type"); setSelectedType(null); }
                else if (step === "details") setStep("time");
                else if (step === "confirm") setStep("details");
              }}
              className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-950 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="grid lg:grid-cols-5 gap-6">
          {/* Host info panel */}
          <div className="lg:col-span-2">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 sticky top-6">
              <div className="flex items-center gap-3 mb-4">
                {host.profileImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={host.profileImage}
                    alt={host.fullName}
                    className="h-12 w-12 rounded-full object-cover"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-full bg-zinc-100 flex items-center justify-center">
                    <UserCircle className="h-6 w-6 text-zinc-400" />
                  </div>
                )}
                <div>
                  <p className="font-semibold text-zinc-950">{host.fullName}</p>
                  <p className="text-xs font-mono text-zinc-400">@{host.username}</p>
                </div>
              </div>
              {host.bio && (
                <p className="text-sm text-zinc-600 leading-relaxed mb-4">{host.bio}</p>
              )}
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Globe className="h-3.5 w-3.5" />
                {host.timezone}
              </div>

              {selectedType && (
                <div className="mt-4 border-t border-zinc-100 pt-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: selectedType.color }} />
                    <span className="text-sm font-medium text-zinc-800">{selectedType.title}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                    <Clock className="h-3.5 w-3.5" />
                    {selectedType.durationMinutes} minutes
                  </div>
                  <div className="flex items-start gap-1.5 text-xs text-zinc-500">
                    <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    {selectedType.meetingLocation}
                  </div>
                  {selectedDate && (
                    <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                      <Calendar className="h-3.5 w-3.5" />
                      {selectedDate}
                    </div>
                  )}
                  {selectedSlot && (
                    <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                      <Clock className="h-3.5 w-3.5" />
                      {selectedSlot.labelHostTz} ({host.timezone})
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Booking steps */}
          <div className="lg:col-span-3">
            {/* Step: Select appointment type */}
            {step === "type" && (
              <div>
                <h2 className="text-base font-semibold text-zinc-950 mb-4">
                  Select a session type
                </h2>
                <div className="space-y-3">
                  {appointmentTypes.map((type) => (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => { setSelectedType(type); setStep("date"); }}
                      className="w-full text-left rounded-xl border border-zinc-200 bg-white p-4 hover:border-zinc-400 hover:bg-zinc-50 transition-all group cursor-pointer"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="mt-1 h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: type.color }}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-zinc-950 group-hover:text-zinc-900">
                            {type.title}
                          </p>
                          {type.description && (
                            <p className="text-xs text-zinc-500 mt-0.5 line-clamp-2">
                              {type.description}
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap gap-3 text-xs text-zinc-400">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" />
                              {type.durationMinutes} min
                            </span>
                            <span className="flex items-center gap-1 truncate">
                              <MapPin className="h-3.5 w-3.5 shrink-0" />
                              {type.meetingLocation}
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-zinc-300 group-hover:text-zinc-500 transition-colors mt-1 shrink-0" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step: Select date (calendar) */}
            {step === "date" && (
              <div>
                <h2 className="text-base font-semibold text-zinc-950 mb-4">
                  Select a date
                </h2>
                <div className="rounded-xl border border-zinc-200 bg-white p-5">
                  {/* Month navigation */}
                  <div className="flex items-center justify-between mb-4">
                    <button
                      type="button"
                      onClick={() => setCurrentMonth((m) => m.minus({ months: 1 }))}
                      disabled={currentMonth <= today.startOf("month")}
                      className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <p className="text-sm font-semibold text-zinc-950">
                      {currentMonth.toFormat("MMMM yyyy")}
                    </p>
                    <button
                      type="button"
                      onClick={() => setCurrentMonth((m) => m.plus({ months: 1 }))}
                      className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50 cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Day headers */}
                  <div className="grid grid-cols-7 gap-1 mb-2">
                    {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                      <p key={d} className="text-center text-xs font-medium text-zinc-400 py-1">
                        {d}
                      </p>
                    ))}
                  </div>

                  {/* Days grid */}
                  <div className="grid grid-cols-7 gap-1">
                    {calendarDays().map((day, i) => {
                      if (day === null) return <div key={`pad-${i}`} />;
                      const dateStr = getDateStr(day);
                      const disabled = isDayDisabled(day);
                      const isSelected = dateStr === selectedDate;
                      return (
                        <button
                          key={day}
                          type="button"
                          disabled={disabled}
                          onClick={() => handleDateSelect(dateStr)}
                          className={`aspect-square rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-zinc-950 text-white"
                              : disabled
                                ? "text-zinc-300 cursor-not-allowed"
                                : "text-zinc-800 hover:bg-zinc-100"
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Step: Select time */}
            {step === "time" && (
              <div>
                <h2 className="text-base font-semibold text-zinc-950 mb-1">
                  Select a time
                </h2>
                <p className="text-xs text-zinc-400 mb-4">
                  Showing slots for {selectedDate} · {host.timezone}
                </p>

                {slotsLoading && (
                  <div className="rounded-xl border border-zinc-200 bg-white py-10 text-center text-sm text-zinc-400">
                    Loading available slots…
                  </div>
                )}

                {!slotsLoading && slotsError && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-700">
                    {slotsError}
                  </div>
                )}

                {!slotsLoading && slots.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {slots.map((slot) => {
                      const isSelected = selectedSlot?.startTimeUtc === slot.startTimeUtc;
                      return (
                        <button
                          key={slot.startTimeUtc}
                          type="button"
                          onClick={() => {
                            setSelectedSlot(slot);
                            setStep("details");
                          }}
                          className={`rounded-lg border py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                            isSelected
                              ? "border-zinc-950 bg-zinc-950 text-white"
                              : "border-zinc-200 bg-white text-zinc-800 hover:border-zinc-400 hover:bg-zinc-50"
                          }`}
                        >
                          {slot.labelHostTz}
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setStep("date")}
                  className="mt-4 text-xs text-zinc-500 hover:text-zinc-950 transition-colors cursor-pointer"
                >
                  ← Choose a different date
                </button>
              </div>
            )}

            {/* Step: Guest details */}
            {step === "details" && selectedSlot && (
              <div>
                <h2 className="text-base font-semibold text-zinc-950 mb-1">
                  Your details
                </h2>
                <p className="text-xs text-zinc-400 mb-5">
                  {selectedDate} at {selectedSlot.labelHostTz} ({host.timezone})
                </p>

                {submitError && (
                  <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {submitError}
                  </div>
                )}

                <form onSubmit={(e) => { e.preventDefault(); setStep("confirm"); }} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-zinc-700">Your name</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="Ananya Rao"
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-zinc-700">Email address</label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-zinc-700">
                      Additional notes{" "}
                      <span className="font-normal text-zinc-400">(optional)</span>
                    </label>
                    <textarea
                      rows={3}
                      value={form.notes}
                      onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                      placeholder="Anything you'd like the host to know beforehand…"
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 resize-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-zinc-950 px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    Continue to confirmation
                  </button>
                </form>
              </div>
            )}

            {/* Step: Confirm */}
            {step === "confirm" && selectedSlot && selectedType && (
              <div>
                <h2 className="text-base font-semibold text-zinc-950 mb-1">
                  Confirm your booking
                </h2>
                <p className="text-xs text-zinc-400 mb-5">
                  Review the details below before confirming.
                </p>

                {submitError && (
                  <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {submitError}
                  </div>
                )}

                <div className="rounded-xl border border-zinc-200 bg-white p-5 mb-5 space-y-3 text-sm">
                  <Row label="Session" value={selectedType.title} />
                  <Row label="Duration" value={`${selectedType.durationMinutes} minutes`} />
                  <Row label="Date" value={selectedDate!} />
                  <Row label="Time" value={`${selectedSlot.labelHostTz} (${host.timezone})`} />
                  <Row label="Location" value={selectedType.meetingLocation} />
                  <div className="border-t border-zinc-100 pt-3 mt-1" />
                  <Row label="Name" value={form.name} />
                  <Row label="Email" value={form.email} />
                  {form.notes && <Row label="Notes" value={form.notes} />}
                </div>

                <form onSubmit={handleSubmit}>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-zinc-950 px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? "Confirming booking…" : "Confirm booking"}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-xs text-zinc-500 shrink-0 pt-0.5">{label}</span>
      <span className="text-xs text-zinc-800 text-right">{value}</span>
    </div>
  );
}
