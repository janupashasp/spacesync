import { requireAdmin } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";
import type { OverviewMetrics } from "@/types";

export async function GET() {
  try {
    await requireAdmin();

    const res = await query<{
      active_rooms: number;
      total_rooms: number;
      is_within_operating_hours: boolean;
      occupied_now: number;
      pending_requests: number;
      upcoming_approved: number;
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
          (SELECT COUNT(*)::int FROM occupied_set) AS occupied_now,
          (SELECT COUNT(*)::int FROM public.bookings WHERE status = 'pending') AS pending_requests,
          (SELECT COUNT(*)::int FROM public.bookings WHERE status = 'approved' AND start_time > NOW()) AS upcoming_approved
    `);

    const row = res.rows[0];
    const payload: OverviewMetrics = {
      active_rooms: row.active_rooms,
      total_rooms: row.total_rooms,
      is_within_operating_hours: row.is_within_operating_hours,
      available_now: row.is_within_operating_hours
        ? Math.max(0, row.active_rooms - row.occupied_now)
        : null,
      occupied_now: row.is_within_operating_hours ? row.occupied_now : null,
      pending_requests: row.pending_requests,
      upcoming_approved: row.upcoming_approved,
    };

    return apiSuccess(payload);
  } catch (err) {
    return handleRouteError(err);
  }
}
