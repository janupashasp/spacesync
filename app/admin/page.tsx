"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatWibDate, formatWibTime } from "@/lib/constants/schedule";
import type { BookingDetail, OverviewMetrics } from "@/types";
import {
  MetricCard,
  PageContainer,
  PageHeading,
  SectionCard,
  SectionHeader,
} from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { BookingStatusBadge } from "@/components/bookings/status-badge";

export default function AdminOverviewPage() {
  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null);
  const [pending, setPending] = useState<BookingDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadOverview() {
    setLoading(true);
    setError(null);
    try {
      const [mRes, bRes] = await Promise.all([
        fetch("/api/analytics/overview").then((r) => r.json()),
        fetch("/api/bookings?status=pending").then((r) => r.json()),
      ]);
      if (mRes.error) {
        setError(mRes.error.message);
        return;
      }
      setMetrics(mRes.data);
      if (bRes.data) setPending(bRes.data.slice(0, 8));
    } catch {
      setError("Unable to load administrator overview.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  return (
    <PageContainer>
      <PageHeading
        title="Administrator Overview"
        subtitle="Monitor real-time room status, pending approvals, and upcoming campus reservations."
        action={
          <Link
            href="/admin/bookings"
            className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
          >
            Review Booking Queue
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={loadOverview} />
      ) : loading && !metrics ? (
        <LoadingState label="Loading system metrics..." />
      ) : metrics ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <MetricCard
              label="Active Rooms"
              value={metrics.active_rooms}
              hint={`${metrics.total_rooms} total rooms`}
            />
            <MetricCard
              label="Available Now"
              value={
                metrics.is_within_operating_hours
                  ? metrics.available_now ?? 0
                  : "Closed"
              }
              tone={metrics.is_within_operating_hours ? "success" : "default"}
              hint={
                metrics.is_within_operating_hours
                  ? "08:00–18:00 WIB"
                  : "Outside operating hours"
              }
            />
            <MetricCard
              label="Occupied Now"
              value={
                metrics.is_within_operating_hours
                  ? metrics.occupied_now ?? 0
                  : "Closed"
              }
              tone={metrics.is_within_operating_hours ? "primary" : "default"}
              hint="Active approved bookings"
            />
            <MetricCard
              label="Pending Requests"
              value={metrics.pending_requests}
              tone="warning"
              hint="Awaiting review"
            />
            <MetricCard
              label="Upcoming Approved"
              value={metrics.upcoming_approved}
              tone="primary"
              hint="Confirmed future slots"
            />
          </div>

          <SectionCard>
            <SectionHeader
              title="Pending Booking Requests"
              description="Recent pending requests awaiting administrator review."
              action={
                <Link
                  href="/admin/bookings"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  View all requests
                </Link>
              }
            />

            {pending.length === 0 ? (
              <EmptyState
                title="No pending booking requests"
                description="All reservation requests have been reviewed."
              />
            ) : (
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/60 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5">Date &amp; Time</th>
                      <th className="px-4 py-2.5">Room</th>
                      <th className="px-4 py-2.5">Requester</th>
                      <th className="px-4 py-2.5">Purpose</th>
                      <th className="px-4 py-2.5">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {pending.map((b) => (
                      <tr key={b.booking_id} className="hover:bg-muted/30">
                        <td className="px-4 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap">
                          {formatWibDate(b.start_time)} ·{" "}
                          {formatWibTime(b.start_time)}–{formatWibTime(b.end_time)}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-medium">
                          <span className="font-mono text-primary mr-1">
                            {b.room_code}
                          </span>
                          {b.room_name}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">
                          {b.user_name}
                        </td>
                        <td className="px-4 py-2.5 text-xs max-w-xs truncate">
                          {b.purpose}
                        </td>
                        <td className="px-4 py-2.5">
                          <BookingStatusBadge
                            status={b.status}
                            isExpired={b.is_expired}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </>
      ) : null}
    </PageContainer>
  );
}
