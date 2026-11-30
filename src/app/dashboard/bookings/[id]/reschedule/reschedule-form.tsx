"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Clock,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import { DateTime } from "luxon";

interface Slot {
  start: string;
  end: string;
  startLocal: string;
  endLocal: string;
}

interface BookingDetails {
  id: string;
  bookingReference: string;
  guestName: string;
  guestEmail: string;
  startTime: string;
  endTime: string;
  status: string;
  appointmentType: {
    id: string;
    title: string;
    durationMinutes: number;
  };
  host: {
    username: string;
    profile: { fullName: string; timezone: string | null } | null;
  };
}

interface Props {
  bookingId: string;
}

export default function RescheduleForm({ bookingId }: Props) {
  const router = useRouter();

  const [booking, setBooking] = useState<BookingDetails | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Calendar state
  const [currentMonth, setCurrentMonth] = useState(DateTime.now().startOf("month"));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Slots state
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);

  // Submission
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // ── Load booking ──────────────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/bookings/${bookingId}`);
        if (!res.ok) throw new Error("Failed to load booking");
        const data = await res.json();
        setBooking(data.booking);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "Could not load booking");
      }
    }
    load();
  }, [bookingId]);

  // ── Load slots for selected date ──────────────────────────────────────────
  async function loadSlots(date: string) {
    if (!booking) return;
    setSlotsLoading(true);
    setSlotsError(null);
    setSlots([]);
    setSelectedSlot(null);
    try {
      const res = await fetch(
        `/api/public/hosts/${booking.host.username}/availability?date=${date}&appointmentTypeId=${booking.appointmentType.id}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load slots");
      setSlots(data.slots ?? []);
    } catch (err) {
      setSlotsError(err instanceof Error ? err.message : "Could not load slots");
    } finally {
      setSlotsLoading(false);
    }
  }

  // ── Calendar helpers ──────────────────────────────────────────────────────
  const today = DateTime.now().startOf("day");
  const monthStart = currentMonth.startOf("month");
  const monthEnd = currentMonth.endOf("month");
  const startPad = monthStart.weekday % 7; // Sun=0
  const totalCells = startPad + monthEnd.day;
  const calendarCells = Array.from({ length: Math.ceil(totalCells / 7) * 7 });

  function handleDayClick(day: DateTime) {
    if (day < today) return;
    const date = day.toISODate()!;
    setSelectedDate(date);
    void loadSlots(date);
  }

  // ── Submit reschedule ─────────────────────────────────────────────────────
  async function handleSubmit() {
    if (!selectedSlot) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/reschedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startTime: selectedSlot.start,
          note: reason.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reschedule failed");
      setSuccess(true);
      setTimeout(() => router.push(`/dashboard/bookings/${bookingId}`), 2000);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  // ── Render: loading / error states ───────────────────────────────────────
  if (loadError) {
    return (
      <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-6 flex items-start gap-3 text-red-400">
        <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
        <span>{loadError}</span>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
      </div>
    );
  }

  if (success) {
    return (
      <div className="rounded-xl bg-green-500/10 border border-green-500/20 p-8 flex flex-col items-center gap-3 text-green-400">
        <CheckCircle className="w-10 h-10" />
        <p className="font-semibold text-lg">Booking rescheduled!</p>
        <p className="text-sm text-zinc-400">Redirecting to booking details…</p>
      </div>
    );
  }

  const tz = booking.host.profile?.timezone ?? "UTC";
  const currentStart = DateTime.fromISO(booking.startTime).setZone(tz);

  return (
    <div className="space-y-8">
      {/* Current booking info */}
      <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-5">
        <p className="text-xs text-zinc-500 uppercase tracking-wider mb-3">Current appointment</p>
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-blue-600/20 rounded-lg flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <p className="text-white font-medium">{booking.appointmentType.title}</p>
            <p className="text-zinc-400 text-sm mt-0.5">
              {currentStart.toFormat("EEEE, MMMM d, yyyy")} at{" "}
              {currentStart.toFormat("h:mm a")} · {booking.appointmentType.durationMinutes} min
            </p>
            <p className="text-zinc-500 text-xs mt-1">
              Guest: {booking.guestName} ({booking.guestEmail})
            </p>
          </div>
        </div>
      </div>

      {/* Calendar */}
      <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-5">
        <div className="flex items-center justify-between mb-5">
          <button
            onClick={() => setCurrentMonth((m) => m.minus({ months: 1 }))}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-white font-medium text-sm">
            {currentMonth.toFormat("MMMM yyyy")}
          </span>
          <button
            onClick={() => setCurrentMonth((m) => m.plus({ months: 1 }))}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 mb-2">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
            <div key={d} className="text-center text-xs text-zinc-600 py-1">
              {d}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-y-1">
          {calendarCells.map((_, i) => {
            const dayNum = i - startPad + 1;
            if (dayNum < 1 || dayNum > monthEnd.day) {
              return <div key={i} />;
            }
            const day = currentMonth.set({ day: dayNum });
            const dateStr = day.toISODate()!;
            const isPast = day < today;
            const isSelected = dateStr === selectedDate;
            const isToday = dateStr === today.toISODate();

            return (
              <button
                key={i}
                onClick={() => !isPast && handleDayClick(day)}
                disabled={isPast}
                className={[
                  "w-full aspect-square flex items-center justify-center rounded-lg text-sm transition-colors",
                  isPast
                    ? "text-zinc-700 cursor-not-allowed"
                    : isSelected
                    ? "bg-blue-600 text-white font-semibold"
                    : isToday
                    ? "bg-zinc-800 text-white font-medium hover:bg-zinc-700"
                    : "text-zinc-300 hover:bg-zinc-800 hover:text-white",
                ].join(" ")}
              >
                {dayNum}
              </button>
            );
          })}
        </div>
      </div>

      {/* Slots */}
      {selectedDate && (
        <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-zinc-500" />
            <p className="text-sm font-medium text-white">
              Available times on{" "}
              {DateTime.fromISO(selectedDate).toFormat("EEEE, MMMM d")}
            </p>
          </div>

          {slotsLoading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
            </div>
          )}

          {slotsError && (
            <p className="text-red-400 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {slotsError}
            </p>
          )}

          {!slotsLoading && !slotsError && slots.length === 0 && (
            <p className="text-zinc-500 text-sm text-center py-8">
              No available slots on this date.
            </p>
          )}

          {!slotsLoading && slots.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {slots.map((slot) => {
                const slotTime = DateTime.fromISO(slot.start).setZone(tz);
                const isActive = selectedSlot?.start === slot.start;
                return (
                  <button
                    key={slot.start}
                    onClick={() => setSelectedSlot(isActive ? null : slot)}
                    className={[
                      "py-2 px-3 rounded-lg text-sm font-medium border transition-colors",
                      isActive
                        ? "bg-blue-600 border-blue-600 text-white"
                        : "bg-zinc-950 border-zinc-700 text-zinc-300 hover:border-blue-500 hover:text-white",
                    ].join(" ")}
                  >
                    {slotTime.toFormat("h:mm a")}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Reason + submit */}
      {selectedSlot && (
        <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">
              Reason for rescheduling{" "}
              <span className="text-zinc-600 font-normal">(optional)</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="e.g. Schedule conflict, need to adjust timing…"
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {submitError && (
            <div className="flex items-start gap-2 text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              {submitError}
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Confirm reschedule
            </button>
            <button
              onClick={() => router.back()}
              className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium rounded-lg transition-colors border border-zinc-700"
            >
              Cancel
            </button>
          </div>

          <p className="text-zinc-600 text-xs">
            New time:{" "}
            <span className="text-zinc-400">
              {DateTime.fromISO(selectedSlot.start).setZone(tz).toFormat("EEEE, MMMM d 'at' h:mm a")}
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
