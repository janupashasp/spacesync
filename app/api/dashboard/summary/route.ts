import { requireAuth } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";
import type { OverviewMetrics } from "@/types";

/**
 * Authenticated user dashboard summary:
 * Active rooms, available/occupied now (or closed outside 08:00-18:00 WIB),
 * and personal booking statistics (PRD Section 5.1 & 20 & 26.1).
 */
export async function GET() {
  try {
    const user = await requireAuth();

    const [roomStatsRes, personalRes] = await Promise.all([
      query<{
        active_rooms: number;
        total_rooms: number;
        is_within_operating_hours: boolean;
        occupied_now: number;
      }>(`
        WITH now_wib AS (
            SELECT (NOW() AT TIME ZONE 'Asia/Jakarta')::time AS local_time
        ),
        active_set AS (
            SELECT room_id FROM public.rooms WHERE status = 'active'
        ),
        occupied_set AS (
            SELECT DISTINCT b.room_id
            FROM public.bookings b
            INNER JOIN active_set a ON a.room_id = b.room_id
            WHERE b.status = 'approved'
              AND b.start_time <= NOW()
              AND b.end_time > NOW()
        )
        SELECT
            (SELECT COUNT(*)::int FROM active_set) AS active_rooms,
            (SELECT COUNT(*)::int FROM public.rooms) AS total_rooms,
            ((SELECT local_time FROM now_wib) >= TIME '08:00:00'
             AND (SELECT local_time FROM now_wib) < TIME '18:00:00') AS is_within_operating_hours,
            (SELECT COUNT(*)::int FROM occupied_set) AS occupied_now
      `),
      query<{
        total: number;
        pending: number;
        approved: number;
        completed: number;
      }>(
        `SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
            COUNT(*) FILTER (WHERE status = 'approved' AND end_time > NOW())::int AS approved,
            COUNT(*) FILTER (WHERE status = 'completed')::int AS completed
         FROM public.bookings
         WHERE user_id = $1`,
        [user.user_id]
      ),
    ]);

    const r = roomStatsRes.rows[0];
    const p = personalRes.rows[0];

    const payload: OverviewMetrics = {
      active_rooms: r.active_rooms,
      total_rooms: r.total_rooms,
      is_within_operating_hours: r.is_within_operating_hours,
      available_now: r.is_within_operating_hours
        ? Math.max(0, r.active_rooms - r.occupied_now)
        : null,
      occupied_now: r.is_within_operating_hours ? r.occupied_now : null,
      pending_requests: p.pending,
      upcoming_approved: p.approved,
      personal_stats: p,
    };

    return apiSuccess(payload);
  } catch (err) {
    return handleRouteError(err);
  }
}
