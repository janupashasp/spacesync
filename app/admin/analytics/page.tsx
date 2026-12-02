"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getTodayWibDate, shiftDateString } from "@/lib/constants/schedule";
import type {
  MonthlyBookingTrend,
  OverviewMetrics,
  RoomPopularityItem,
  RoomUtilizationItem,
} from "@/types";
import { Button } from "@/components/ui/button";
import {
  MetricCard,
  PageContainer,
  PageHeading,
  SectionCard,
  SectionHeader,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-controls";
import { ErrorState, LoadingState } from "@/components/ui/states";

interface BookingAnalyticsPayload {
  monthly_trends: MonthlyBookingTrend[];
  summary: {
    total_bookings: number;
    avg_duration_minutes: number;
    pending: number;
    approved: number;
    completed: number;
    rejected: number;
    cancelled: number;
  };
  included_statuses_note: string;
}

interface UtilizationPayload {
  period: {
    date_from: string;
    date_to: string;
    reporting_days: number;
    operational_hours_per_room: number;
  };
  population_note: string;
  popularity: RoomPopularityItem[];
  utilization: RoomUtilizationItem[];
}

export default function AdminAnalyticsPage() {
  const today = getTodayWibDate();
  const [dateFrom, setDateFrom] = useState(shiftDateString(today, -89));
  const [dateTo, setDateTo] = useState(today);

  const [overview, setOverview] = useState<OverviewMetrics | null>(null);
  const [bookingAnalytics, setBookingAnalytics] =
    useState<BookingAnalyticsPayload | null>(null);
  const [utilization, setUtilization] = useState<UtilizationPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ dateFrom, dateTo }).toString();
      const [ovRes, bkRes, utRes] = await Promise.all([
        fetch("/api/analytics/overview").then((r) => r.json()),
        fetch(`/api/analytics/bookings?${qs}`).then((r) => r.json()),
        fetch(`/api/analytics/utilization?${qs}`).then((r) => r.json()),
      ]);
      if (ovRes.error || bkRes.error || utRes.error) {
        setError(
          ovRes.error?.message ||
            bkRes.error?.message ||
            utRes.error?.message ||
            "Unable to load analytics."
        );
        return;
      }
      setOverview(ovRes.data);
      setBookingAnalytics(bkRes.data);
      setUtilization(utRes.data);
    } catch {
      setError("Unable to load reservation analytics.");
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  return (
    <PageContainer>
      <PageHeading
        title="Reservation Analytics"
        subtitle="SQL-aggregated reservation trends, room popularity, and scheduled utilization."
      />

      {/* Date Range Filter */}
      <SectionCard>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadAnalytics();
          }}
          className="flex flex-wrap items-end gap-4"
        >
          <div>
            <Label htmlFor="an-from">Reporting Period From</Label>
            <Input
              id="an-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="an-to">Reporting Period To</Label>
            <Input
              id="an-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={loading}>
            Apply Range
          </Button>
        </form>
      </SectionCard>

      {error ? (
        <ErrorState message={error} onRetry={loadAnalytics} />
      ) : loading && !overview ? (
        <LoadingState label="Computing SQL analytics..." />
      ) : overview && bookingAnalytics && utilization ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="Total Bookings (Period)"
              value={bookingAnalytics.summary.total_bookings}
              hint={`${bookingAnalytics.summary.completed} completed · ${bookingAnalytics.summary.approved} approved`}
            />
            <MetricCard
              label="Avg Booking Duration"
              value={`${bookingAnalytics.summary.avg_duration_minutes} min`}
              tone="primary"
              hint="Approved & completed bookings"
            />
            <MetricCard
              label="Pending Requests"
              value={overview.pending_requests}
              tone="warning"
              hint="Currently awaiting review"
            />
            <MetricCard
              label="Active Rooms"
              value={overview.active_rooms}
              tone="success"
              hint={`${utilization.period.reporting_days} days × 10h = ${utilization.period.operational_hours_per_room}h/room`}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Monthly Booking Trends Line Chart (PRD 26.2 & 26.5) */}
            <SectionCard>
              <SectionHeader
                title="Monthly Booking Trends"
                description={bookingAnalytics.included_statuses_note}
              />
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={bookingAnalytics.monthly_trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 12, fill: "#64748B" }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: "#64748B" }}
                    />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="total"
                      name="All Statuses"
                      stroke="#2563EB"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="completed"
                      name="Completed"
                      stroke="#15803D"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            {/* Most Popular Rooms Bar Chart (PRD 16.3, 26.3 & 26.5) */}
            <SectionCard>
              <SectionHeader
                title="Most Popular Rooms"
                description="Ranked by completed booking count (LEFT JOIN rooms and bookings)."
              />
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={utilization.popularity.slice(0, 8)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="room_code"
                      tick={{ fontSize: 12, fill: "#64748B" }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: "#64748B" }}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="completed_bookings"
                      name="Completed Bookings"
                      fill="#2563EB"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>

          {/* Room Scheduled Utilization Table (PRD 26.4 & 26.5) */}
          <SectionCard>
            <SectionHeader
              title="Scheduled Room Utilization (Active Rooms Only)"
              description={utilization.population_note}
            />
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/60 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Room</th>
                    <th className="px-4 py-3">Building &amp; Type</th>
                    <th className="px-4 py-3 text-right">Bookings</th>
                    <th className="px-4 py-3 text-right">Reserved Hours</th>
                    <th className="px-4 py-3 text-right">Operational Hours</th>
                    <th className="px-4 py-3 text-right">Scheduled Utilization</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {utilization.utilization.map((row) => (
                    <tr key={row.room_id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-semibold text-primary mr-1.5">
                          {row.room_code}
                        </span>
                        <span className="font-medium text-foreground">
                          {row.room_name}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {row.building_name} · {row.type_name}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {row.booking_count}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {row.reserved_hours.toFixed(1)}h
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                        {row.operational_hours.toFixed(0)}h
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                        <div className="inline-flex items-center gap-2">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full bg-primary"
                              style={{
                                width: `${Math.min(100, row.utilization_percent)}%`,
                              }}
                            />
                          </div>
                          <span>{row.utilization_percent.toFixed(1)}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      ) : null}
    </PageContainer>
  );
}
