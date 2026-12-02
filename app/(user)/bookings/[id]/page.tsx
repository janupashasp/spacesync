"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { formatWibDate, formatWibTime } from "@/lib/constants/schedule";
import type { BookingDetail } from "@/types";
import { PageContainer, PageHeading, SectionCard } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { BookingStatusBadge } from "@/components/bookings/status-badge";

export default function BookingDetailPage() {
  const params = useParams<{ id: string }>();
  const bookingId = Number(params.id);

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBooking = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/bookings/${bookingId}`);
      const json = await res.json();
      if (!res.ok || json.error) {
        setError(json.error?.message ?? "Unable to load booking details.");
        return;
      }
      setBooking(json.data);
    } catch {
      setError("Unable to load booking details.");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (Number.isInteger(bookingId) && bookingId > 0) {
      loadBooking();
    }
  }, [bookingId, loadBooking]);

  if (loading) {
    return (
      <PageContainer>
        <LoadingState label="Loading booking details..." />
      </PageContainer>
    );
  }

  if (error || !booking) {
    return (
      <PageContainer>
        <ErrorState message={error ?? "Booking not found."} onRetry={loadBooking} />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div>
        <Link
          href="/bookings"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Bookings
        </Link>
      </div>

      <PageHeading
        title={`Booking #${booking.booking_id}`}
        subtitle={`${booking.room_code} — ${booking.room_name} (${booking.building_name})`}
        action={
          <BookingStatusBadge
            status={booking.status}
            isExpired={booking.is_expired}
          />
        }
      />

      <SectionCard>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Date</dt>
            <dd className="mt-1 font-mono font-medium tabular-nums">
              {formatWibDate(booking.start_time)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Time Window (WIB)</dt>
            <dd className="mt-1 font-mono font-medium tabular-nums">
              {formatWibTime(booking.start_time)} – {formatWibTime(booking.end_time)} (
              {booking.duration_minutes} min)
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Participants</dt>
            <dd className="mt-1 font-mono font-medium tabular-nums">
              {booking.participants} / {booking.room_capacity} capacity
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Requester</dt>
            <dd className="mt-1 font-medium">{booking.user_name}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Room Category</dt>
            <dd className="mt-1 font-medium">{booking.type_name}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Reviewed By</dt>
            <dd className="mt-1 font-medium">
              {booking.reviewer_name ?? "Not yet reviewed"}
            </dd>
          </div>
          <div className="sm:col-span-2 lg:col-span-3 border-t border-border pt-4">
            <dt className="text-xs text-muted-foreground">Activity Purpose</dt>
            <dd className="mt-1 text-foreground">{booking.purpose}</dd>
          </div>
          {booking.rejection_reason ? (
            <div className="sm:col-span-2 lg:col-span-3 rounded-md border border-red-200 bg-danger-surface/60 p-3">
              <dt className="text-xs font-semibold text-danger">Rejection Reason</dt>
              <dd className="mt-1 text-sm text-danger">{booking.rejection_reason}</dd>
            </div>
          ) : null}
        </dl>
      </SectionCard>
    </PageContainer>
  );
}
