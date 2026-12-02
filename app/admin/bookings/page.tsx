"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, CircleCheck, XCircle } from "lucide-react";
import { formatWibDate, formatWibTime } from "@/lib/constants/schedule";
import type { BookingDetail, Building, RoomCatalogItem } from "@/types";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeading, SectionCard } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Label, Select, Textarea } from "@/components/ui/form-controls";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { BookingStatusBadge } from "@/components/bookings/status-badge";

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<BookingDetail[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [rooms, setRooms] = useState<RoomCatalogItem[]>([]);

  const [statusFilter, setStatusFilter] = useState("pending");
  const [buildingId, setBuildingId] = useState("");
  const [roomId, setRoomId] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [actionBusyId, setActionBusyId] = useState<number | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Reject dialog state
  const [rejectTarget, setRejectTarget] = useState<BookingDetail | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set("status", statusFilter);
      if (buildingId) qs.set("buildingId", buildingId);
      if (roomId) qs.set("roomId", roomId);

      const res = await fetch(`/api/bookings?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || json.error) {
        setError(json.error?.message ?? "Unable to load bookings.");
        return;
      }
      setBookings(json.data);
    } catch {
      setError("Unable to load bookings. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, buildingId, roomId]);

  useEffect(() => {
    Promise.all([
      fetch("/api/buildings").then((r) => r.json()),
      fetch("/api/rooms?includeInactive=true").then((r) => r.json()),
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

  async function handleApprove(b: BookingDetail) {
    setActionBusyId(b.booking_id);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await fetch(`/api/bookings/${b.booking_id}/approve`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setBannerError(json.error?.message ?? "Approval failed.");
        return;
      }
      setBannerSuccess(
        `Reservation #${b.booking_id} (${b.room_code}) approved atomically.`
      );
      loadBookings();
    } catch {
      setBannerError("Network error while approving booking.");
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleRejectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError("Rejection reason is required.");
      return;
    }

    setActionBusyId(rejectTarget.booking_id);
    setRejectError(null);
    setBannerError(null);
    setBannerSuccess(null);

    try {
      const res = await fetch(`/api/bookings/${rejectTarget.booking_id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rejection_reason: rejectReason.trim() }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setRejectError(json.error?.message ?? "Rejection failed.");
        return;
      }
      setBannerSuccess(`Reservation #${rejectTarget.booking_id} rejected.`);
      setRejectTarget(null);
      setRejectReason("");
      loadBookings();
    } catch {
      setRejectError("Network error while rejecting booking.");
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleComplete(b: BookingDetail) {
    setActionBusyId(b.booking_id);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await fetch(`/api/bookings/${b.booking_id}/complete`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setBannerError(json.error?.message ?? "Completion failed.");
        return;
      }
      setBannerSuccess(`Reservation #${b.booking_id} marked as completed.`);
      loadBookings();
    } catch {
      setBannerError("Network error while completing booking.");
    } finally {
      setActionBusyId(null);
    }
  }

  function isCompletable(b: BookingDetail) {
    return (
      b.status === "approved" && new Date(b.end_time).getTime() <= Date.now()
    );
  }

  return (
    <PageContainer>
      <PageHeading
        title="Booking Management"
        subtitle="Review pending requests, enforce conflict-free approvals, and mark finished reservations as completed."
      />

      {bannerError ? (
        <div
          className="flex items-start gap-2 rounded-md border border-red-200 bg-danger-surface p-3.5 text-sm text-danger"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{bannerError}</span>
        </div>
      ) : null}

      {bannerSuccess ? (
        <div
          className="flex items-center gap-2 rounded-md border border-green-200 bg-success-surface p-3.5 text-sm text-success"
          role="status"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{bannerSuccess}</span>
        </div>
      ) : null}

      <SectionCard>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <Label htmlFor="adm-status">Status</Label>
            <Select
              id="adm-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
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
            <Label htmlFor="adm-building">Building</Label>
            <Select
              id="adm-building"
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
            <Label htmlFor="adm-room">Room</Label>
            <Select
              id="adm-room"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
            >
              <option value="">All Rooms</option>
              {rooms.map((r) => (
                <option key={r.room_id} value={r.room_id}>
                  {r.room_code} — {r.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </SectionCard>

      {error ? (
        <ErrorState message={error} onRetry={loadBookings} />
      ) : loading ? (
        <LoadingState label="Loading booking requests..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings match this filter"
          description="Switch the status filter to inspect other reservations."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/60 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">ID &amp; Schedule (WIB)</th>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Requester &amp; Purpose</th>
                <th className="px-4 py-3 text-right">Pax</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {bookings.map((b) => {
                const busy = actionBusyId === b.booking_id;
                return (
                  <tr key={b.booking_id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-xs tabular-nums">
                      <div className="font-semibold text-foreground">
                        #{b.booking_id} · {formatWibDate(b.start_time)}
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
                        {b.building_name} · Cap {b.room_capacity}
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-sm">
                      <div className="text-xs font-medium text-foreground">
                        {b.user_name}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {b.purpose}
                      </p>
                      {b.rejection_reason ? (
                        <p className="mt-0.5 text-xs text-danger">
                          Rejected: {b.rejection_reason}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {b.participants}/{b.room_capacity}
                    </td>
                    <td className="px-4 py-3">
                      <BookingStatusBadge
                        status={b.status}
                        isExpired={b.is_expired}
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {b.status === "pending" ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={busy || b.is_expired}
                              title={
                                b.is_expired
                                  ? "Expired pending requests cannot be approved"
                                  : "Approve request"
                              }
                              onClick={() => handleApprove(b)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </Button>
                            <Button
                              type="button"
                              variant="danger-outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => {
                                setRejectTarget(b);
                                setRejectReason("");
                                setRejectError(null);
                              }}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </Button>
                          </>
                        ) : null}

                        {isCompletable(b) ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            onClick={() => handleComplete(b)}
                          >
                            <CircleCheck className="h-3.5 w-3.5" />
                            Complete
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Rejection Reason Dialog (BR-33) */}
      <Dialog
        open={rejectTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent
          title={
            rejectTarget
              ? `Reject Booking #${rejectTarget.booking_id}`
              : "Reject Booking"
          }
          description="A non-empty rejection reason is required and will be stored in the booking record."
        >
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <div>
              <Label htmlFor="reject-reason">Rejection Reason</Label>
              <Textarea
                id="reject-reason"
                placeholder="Explain why this booking request cannot be approved..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                required
              />
            </div>

            {rejectError ? (
              <div
                className="flex items-center gap-2 rounded-md border border-red-200 bg-danger-surface p-3 text-xs text-danger"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{rejectError}</span>
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                disabled={actionBusyId !== null}
              >
                Confirm Rejection
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
