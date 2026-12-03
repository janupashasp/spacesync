"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, RotateCcw } from "lucide-react";
import { formatWibDate, formatWibTime } from "@/lib/constants/schedule";
import type { BookingDetail, Building, RoomCatalogItem } from "@/types";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeading, SectionCard } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { BookingStatusBadge } from "@/components/bookings/status-badge";

export default function MyBookingsPage() {
  const requestIdRef = useRef(0);
  const [bookings, setBookings] = useState<BookingDetail[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [rooms, setRooms] = useState<RoomCatalogItem[]>([]);

  const [status, setStatus] = useState("");
  const [buildingId, setBuildingId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cancelTarget, setCancelTarget] = useState<BookingDetail | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ scope: "mine" });
      if (status) qs.set("status", status);
      if (buildingId) qs.set("buildingId", buildingId);
      if (roomId) qs.set("roomId", roomId);
      if (dateFrom) qs.set("dateFrom", dateFrom);
      if (dateTo) qs.set("dateTo", dateTo);

      const res = await fetch(`/api/bookings?${qs.toString()}`);
      const json = await res.json();
      if (requestId !== requestIdRef.current) return;
      if (!res.ok || json.error) {
        setError(json.error?.message ?? "Unable to load bookings.");
        return;
      }
      setBookings(json.data);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setError("Unable to load booking history. Please try again.");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [status, buildingId, roomId, dateFrom, dateTo]);

  useEffect(() => {
    Promise.all([
      fetch("/api/buildings").then((r) => r.json()),
      fetch("/api/rooms").then((r) => r.json()),
    ])
      .then(([b, r]) => {
        if (b.data) setBuildings(b.data);
        if (r.data) setRooms(r.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  function canCancel(b: BookingDetail) {
    return (
      (b.status === "pending" || b.status === "approved") &&
      new Date(b.start_time).getTime() > Date.now()
    );
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await fetch(`/api/bookings/${cancelTarget.booking_id}/cancel`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setActionError(json.error?.message ?? "Failed to cancel booking.");
        return;
      }
      setCancelTarget(null);
      setActionSuccess("Booking cancelled successfully.");
      loadBookings();
    } catch {
      setActionError("Network error while cancelling booking.");
    } finally {
      setCancelling(false);
    }
  }

  function resetFilters() {
    setStatus("");
    setBuildingId("");
    setRoomId("");
    setDateFrom("");
    setDateTo("");
  }

  return (
    <PageContainer>
      <PageHeading
        title="My Bookings"
        subtitle="Track pending requests, upcoming confirmed reservations, and historical records."
        action={
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
          >
            New Reservation
          </Link>
        }
      />

      {actionSuccess ? (
        <div
          className="flex items-center gap-2 rounded-md border border-green-200 bg-success-surface p-3 text-xs text-success"
          role="status"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      ) : null}

      <SectionCard>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <Label htmlFor="bk-status">Status</Label>
            <Select
              id="bk-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="completed">Completed</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="bk-building">Building</Label>
            <Select
              id="bk-building"
              value={buildingId}
              onChange={(e) => setBuildingId(e.target.value)}
            >
              <option value="">All Buildings</option>
              {buildings.map((b) => (
                <option key={b.building_id} value={b.building_id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="bk-room">Room</Label>
            <Select
              id="bk-room"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
            >
              <option value="">All Rooms</option>
              {rooms.filter((r) => !buildingId || String(r.building_id) === buildingId).map((r) => (
                <option key={r.room_id} value={r.room_id}>
                  {r.room_code} — {r.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="bk-from">From Date</Label>
            <Input
              id="bk-from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="bk-to">To Date</Label>
            <Input
              id="bk-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={resetFilters}
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </Button>
          </div>
        </div>
      </SectionCard>

      {error ? (
        <ErrorState message={error} onRetry={loadBookings} />
      ) : loading ? (
        <LoadingState label="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No booking requests yet."
          description="Use the Smart Room Finder or Schedule Timeline to submit a reservation request."
          action={
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-xs font-medium text-white hover:bg-primary-hover"
            >
              Find a Room
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/60 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Date &amp; Time (WIB)</th>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Purpose</th>
                <th className="px-4 py-3 text-right">Pax</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {bookings.map((b) => (
                <tr key={b.booking_id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 whitespace-nowrap font-mono text-xs tabular-nums">
                    <div className="font-medium text-foreground">
                      {formatWibDate(b.start_time)}
                    </div>
                    <div className="text-muted-foreground">
                      {formatWibTime(b.start_time)}–{formatWibTime(b.end_time)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">
                      <span className="font-mono text-xs text-primary mr-1.5">
                        {b.room_code}
                      </span>
                      {b.room_name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {b.building_name}
                    </div>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <p className="truncate text-foreground" title={b.purpose}>
                      {b.purpose}
                    </p>
                    {b.rejection_reason ? (
                      <p className="mt-0.5 text-xs text-danger truncate">
                        Reason: {b.rejection_reason}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                    {b.participants}
                  </td>
                  <td className="px-4 py-3">
                    <BookingStatusBadge
                      status={b.status}
                      isExpired={b.is_expired}
                    />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={`/bookings/${b.booking_id}`}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </Link>
                      {canCancel(b) ? (
                        <Button
                          type="button"
                          variant="danger-outline"
                          size="sm"
                          onClick={() => {
                            setActionError(null);
                            setCancelTarget(b);
                          }}
                        >
                          Cancel
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Destructive Cancellation Confirmation Dialog (PRD Section 24) */}
      <Dialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
      >
        <DialogContent
          title="Cancel Reservation"
          description="Cancelled bookings cannot be restored. You may create a new booking request instead."
        >
          {cancelTarget ? (
            <div className="space-y-4 text-sm">
              <div className="rounded-md border border-border bg-muted/40 p-3 space-y-1">
                <p className="font-medium text-foreground">
                  {cancelTarget.room_code} — {cancelTarget.room_name}
                </p>
                <p className="font-mono text-xs tabular-nums text-muted-foreground">
                  {formatWibDate(cancelTarget.start_time)} ·{" "}
                  {formatWibTime(cancelTarget.start_time)}–
                  {formatWibTime(cancelTarget.end_time)} WIB
                </p>
                <p className="text-xs text-muted-foreground">
                  Purpose: {cancelTarget.purpose}
                </p>
              </div>

              {actionError ? (
                <div
                  className="flex items-start gap-2 rounded-md border border-red-200 bg-danger-surface p-3 text-xs text-danger"
                  role="alert"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              ) : null}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCancelTarget(null)}
                  disabled={cancelling}
                >
                  Keep Booking
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  onClick={handleConfirmCancel}
                  disabled={cancelling}
                >
                  {cancelling ? "Cancelling..." : "Confirm Cancellation"}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
