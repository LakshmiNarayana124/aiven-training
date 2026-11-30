"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookingStatus } from "@prisma/client";

type BookingData = {
  id: string;
  status: BookingStatus;
  cancellationReason?: string | null;
};

export function BookingActions({ booking }: { booking: BookingData }) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [showCancelForm, setShowCancelForm] = useState(false);

  async function doAction(endpoint: string, body?: object) {
    setLoading(endpoint);
    try {
      const res = await fetch(`/api/bookings/${booking.id}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setLoading(null);
    }
  }

  const isCancellable =
    booking.status === BookingStatus.PENDING ||
    booking.status === BookingStatus.CONFIRMED;

  const isCompletable =
    booking.status === BookingStatus.CONFIRMED ||
    booking.status === BookingStatus.PENDING;

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-3">
      <h2 className="text-sm font-semibold text-zinc-950 mb-4">Actions</h2>

      {booking.status === BookingStatus.PENDING && (
        <button
          type="button"
          disabled={loading === "confirm"}
          onClick={() => doAction("confirm")}
          className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-60 cursor-pointer"
        >
          {loading === "confirm" ? "Confirming…" : "Confirm booking"}
        </button>
      )}

      {isCompletable && (
        <button
          type="button"
          disabled={loading === "complete"}
          onClick={() => doAction("complete")}
          className="w-full rounded-lg border border-zinc-200 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors disabled:opacity-60 cursor-pointer"
        >
          {loading === "complete" ? "Saving…" : "Mark as completed"}
        </button>
      )}

      {isCancellable && !showCancelForm && (
        <button
          type="button"
          onClick={() => setShowCancelForm(true)}
          className="w-full rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
        >
          Cancel booking
        </button>
      )}

      {showCancelForm && (
        <div className="space-y-3 border-t border-zinc-100 pt-3">
          <label className="block text-xs font-medium text-zinc-700">
            Cancellation reason (optional)
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Let the guest know why..."
            className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200 resize-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading === "cancel"}
              onClick={() => doAction("cancel", { reason: reason || null })}
              className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading === "cancel" ? "Cancelling…" : "Confirm cancel"}
            </button>
            <button
              type="button"
              onClick={() => setShowCancelForm(false)}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {booking.status === BookingStatus.CANCELLED && booking.cancellationReason && (
        <div className="rounded-lg bg-zinc-50 border border-zinc-100 p-3">
          <p className="text-xs font-medium text-zinc-500 mb-1">Cancellation reason</p>
          <p className="text-sm text-zinc-700">{booking.cancellationReason}</p>
        </div>
      )}

      {(booking.status === BookingStatus.COMPLETED ||
        booking.status === BookingStatus.CANCELLED) && (
        <p className="text-xs text-zinc-400 text-center">
          No further actions available for this booking.
        </p>
      )}
    </div>
  );
}
