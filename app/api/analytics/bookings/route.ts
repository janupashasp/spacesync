import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { buildWibTimestamp, shiftDateString } from "@/lib/constants/schedule";
import { query } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";
import { dateStringSchema } from "@/lib/validations/schemas";
import type { MonthlyBookingTrend } from "@/types";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = request.nextUrl;
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (dateFrom) {
      const validFrom = dateStringSchema.parse(dateFrom);
      params.push(buildWibTimestamp(validFrom, "00:00"));
      conditions.push(`start_time >= $${params.length}`);
    }
    if (dateTo) {
      const validTo = dateStringSchema.parse(dateTo);
      params.push(buildWibTimestamp(shiftDateString(validTo, 1), "00:00"));
      conditions.push(`start_time < $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const [monthlyRes, summaryRes] = await Promise.all([
      query<MonthlyBookingTrend>(
        `SELECT
            to_char((start_time AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM') AS month,
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
            COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
            COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
            COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected,
            COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
         FROM public.bookings
         ${whereClause}
         GROUP BY month
         ORDER BY month ASC`,
        params
      ),
      query<{
        total_bookings: number;
        avg_duration_minutes: number;
        pending: number;
        approved: number;
        completed: number;
        rejected: number;
        cancelled: number;
      }>(
        `SELECT
            COUNT(*)::int AS total_bookings,
            COALESCE(
              ROUND(AVG(EXTRACT(EPOCH FROM (end_time - start_time)) / 60.0)
              FILTER (WHERE status IN ('approved', 'completed')), 1),
              0
            )::float AS avg_duration_minutes,
            COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
            COUNT(*) FILTER (WHERE status = 'approved')::int AS approved,
            COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
            COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected,
            COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
         FROM public.bookings
         ${whereClause}`,
        params
      ),
    ]);

    return apiSuccess({
      monthly_trends: monthlyRes.rows,
      summary: summaryRes.rows[0],
      included_statuses_note:
        "Monthly trend counts all booking statuses grouped by reservation start date (Asia/Jakarta). Average duration includes approved and completed bookings.",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
