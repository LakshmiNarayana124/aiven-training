"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, CalendarClock, ArrowRight } from "lucide-react";
import { BookingStatus } from "@prisma/client";
import { BookingStatusBadge } from "@/components/ui/status-badge";
import { formatDateTimeInZone } from "@/shared/utils/time";

type Booking = {
  id: string;
  bookingReference: string;
  guestName: string;
  guestEmail: string;
  startTime: Date;
  endTime: Date;
  status: BookingStatus;
  appointmentType: { title: string; color: string; durationMinutes: number };
};

type Metrics = {
  totalCount: number;
  upcomingCount: number;
  completedCount: number;
  cancelledCount: number;
  pendingCount: number;
};

const STATUS_TABS = [
  { label: "All", value: "ALL" },
  { label: "Upcoming", value: "CONFIRMED" },
  { label: "Pending", value: "PENDING" },
  { label: "Completed", value: "COMPLETED" },
  { label: "Cancelled", value: "CANCELLED" },
];

export function BookingsManager({
  bookings: initialBookings,
  metrics,
  hostTimezone,
  initialStatus,
}: {
  bookings: Booking[];
  metrics: Metrics;
  hostTimezone: string;
  initialStatus: string;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [search, setSearch] = useState("");
  const [bookings, setBookings] = useState(initialBookings);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState<string | null>(null);

  async function fetchBookings(newStatus: string, newSearch?: string) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: newStatus });
      if (newSearch) params.set("search", newSearch);
      const res = await fetch(`/api/bookings?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setBookings(data.bookings);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleStatusTab(s: string) {
    setStatus(s);
    await fetchBookings(s, search);
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    await fetchBookings(status, search);
  }

  async function action(bookingId: string, endpoint: string) {
    setActing(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/${endpoint}`, { method: "POST" });
      if (res.ok) {
        await fetchBookings(status, search);
      }
    } finally {
      setActing(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-zinc-950">Bookings</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage all guest appointments in one place.
        </p>
      </div>

      {/* Stats strip */}
      <div className="flex flex-wrap gap-4 text-sm">
        {[
          { label: "Total", value: metrics.totalCount },
          { label: "Upcoming", value: metrics.upcomingCount },
          { label: "Pending", value: metrics.pendingCount },
          { label: "Completed", value: metrics.completedCount },
          { label: "Cancelled", value: metrics.cancelledCount },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-zinc-200 bg-white px-4 py-2">
            <span className="font-bold text-zinc-950">{s.value}</span>
            <span className="ml-1.5 text-zinc-500 text-xs">{s.label}</span>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Status tabs */}
        <div className="flex gap-1 p-1 rounded-lg border border-zinc-200 bg-zinc-50 overflow-x-auto">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => handleStatusTab(tab.value)}
              className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                status === tab.value
                  ? "bg-white text-zinc-950 shadow-sm border border-zinc-200"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2 flex-1">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
            <input
              type="text"
              placeholder="Search by name, email, reference…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-200"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition-colors cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>

      {/* Table */}
      {loading ? (
        <div className="rounded-xl border border-zinc-200 bg-white py-16 text-center">
          <p className="text-sm text-zinc-400">Loading…</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-200 bg-white py-16 text-center">
          <CalendarClock className="h-8 w-8 text-zinc-300 mx-auto mb-3" />
          <p className="text-sm text-zinc-500">No bookings match your filter.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50 text-left">
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500">Reference</th>
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500">Guest</th>
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500 hidden sm:table-cell">Session</th>
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500 hidden md:table-cell">Date & Time</th>
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500">Status</th>
                  <th className="px-4 py-3 text-xs font-medium text-zinc-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {bookings.map((booking) => (
                  <tr key={booking.id} className="hover:bg-zinc-50 transition-colors">
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-zinc-600">
                        {booking.bookingReference}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-zinc-900 truncate max-w-[140px]">
                        {booking.guestName}
                      </p>
                      <p className="text-xs text-zinc-400 truncate max-w-[140px]">
                        {booking.guestEmail}
                      </p>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: booking.appointmentType.color }}
                        />
                        <span className="text-xs text-zinc-700 truncate max-w-[140px]">
                          {booking.appointmentType.title}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-xs text-zinc-600">
                      {formatDateTimeInZone(booking.startTime, hostTimezone, "MMM d, h:mm a")}
                    </td>
                    <td className="px-4 py-3">
                      <BookingStatusBadge status={booking.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Link
                          href={`/dashboard/bookings/${booking.id}`}
                          className="rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:text-zinc-950 hover:bg-zinc-50 transition-colors"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        {booking.status === BookingStatus.PENDING && (
                          <button
                            type="button"
                            disabled={acting === booking.id}
                            onClick={() => action(booking.id, "confirm")}
                            className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Confirm
                          </button>
                        )}
                        {(booking.status === BookingStatus.PENDING || booking.status === BookingStatus.CONFIRMED) && (
                          <button
                            type="button"
                            disabled={acting === booking.id}
                            onClick={() => action(booking.id, "cancel")}
                            className="rounded-md border border-zinc-200 px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        )}
                        {booking.status === BookingStatus.CONFIRMED && (
                          <button
                            type="button"
                            disabled={acting === booking.id}
                            onClick={() => action(booking.id, "complete")}
                            className="rounded-md border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Complete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
