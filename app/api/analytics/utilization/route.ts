import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import {
  buildWibTimestamp,
  getTodayWibDate,
  shiftDateString,
} from "@/lib/constants/schedule";
import { query } from "@/lib/database/pool";
import { apiSuccess, AppError, handleRouteError } from "@/lib/utils/api-response";
import { dateStringSchema } from "@/lib/validations/schemas";
import type { RoomPopularityItem, RoomUtilizationItem } from "@/types";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    const { searchParams } = request.nextUrl;

    const today = getTodayWibDate();
    const rawFrom = searchParams.get("dateFrom") || shiftDateString(today, -29);
    const rawTo = searchParams.get("dateTo") || today;

    const dateFrom = dateStringSchema.parse(rawFrom);
    const dateTo = dateStringSchema.parse(rawTo);

    if (dateFrom > dateTo) {
      throw new AppError(
        "INVALID_DATE_RANGE",
        "Start date must be on or before end date.",
        400
      );
    }

    const periodStart = buildWibTimestamp(dateFrom, "00:00");
    const periodEnd = buildWibTimestamp(shiftDateString(dateTo, 1), "00:00");

    // Calculate inclusive reporting days
    const startMs = new Date(`${dateFrom}T00:00:00Z`).getTime();
    const endMs = new Date(`${dateTo}T00:00:00Z`).getTime();
    const reportingDays = Math.round((endMs - startMs) / 86_400_000) + 1;
    const operationalHours = reportingDays * 10; // 08:00-18:00 = 10 hrs/day (PRD 26.4)

    const [popularityRes, utilizationRes] = await Promise.all([
      // PRD Section 16.3 & 26.3: Rank rooms based on completed booking counts
      query<RoomPopularityItem>(`
        SELECT
            r.room_id,
            r.room_code,
            r.name AS room_name,
            b.name AS building_name,
            COUNT(bk.booking_id) FILTER (WHERE bk.status = 'completed')::int AS completed_bookings,
            COUNT(bk.booking_id)::int AS total_bookings
        FROM public.rooms r
        INNER JOIN public.buildings b ON b.building_id = r.building_id
        LEFT JOIN public.bookings bk ON bk.room_id = r.room_id
        GROUP BY r.room_id, r.room_code, r.name, b.name
        ORDER BY completed_bookings DESC, r.room_code ASC
      `),
      // PRD Section 26.4: Scheduled Utilization for currently active rooms with interval clipping
      query<RoomUtilizationItem>(
        `SELECT
            r.room_id,
            r.room_code,
            r.name AS room_name,
            b.name AS building_name,
            rt.type_name,
            r.capacity,
            COALESCE(
                ROUND(
                    SUM(
                        GREATEST(
                            0,
                            EXTRACT(
                                EPOCH FROM (
                                    LEAST(bk.end_time, $2::timestamptz) -
                                    GREATEST(bk.start_time, $1::timestamptz)
                                )
                            ) / 3600.0
                        )
                    ),
                    2
                ),
                0
            )::float AS reserved_hours,
            $3::float AS operational_hours,
            COALESCE(
                ROUND(
                    (
                        SUM(
                            GREATEST(
                                0,
                                EXTRACT(
                                    EPOCH FROM (
                                        LEAST(bk.end_time, $2::timestamptz) -
                                        GREATEST(bk.start_time, $1::timestamptz)
                                    )
                                ) / 3600.0
                            )
                        ) / NULLIF($3::numeric, 0)
                    ) * 100.0,
                    1
                ),
                0
            )::float AS utilization_percent,
            COUNT(bk.booking_id)::int AS booking_count
         FROM public.rooms r
         INNER JOIN public.buildings b ON b.building_id = r.building_id
         INNER JOIN public.room_types rt ON rt.type_id = r.type_id
         LEFT JOIN public.bookings bk
            ON bk.room_id = r.room_id
           AND bk.status IN ('approved', 'completed')
           AND bk.start_time < $2::timestamptz
           AND bk.end_time > $1::timestamptz
         WHERE r.status = 'active'
         GROUP BY r.room_id, r.room_code, r.name, b.name, rt.type_name, r.capacity
         ORDER BY utilization_percent DESC, r.room_code ASC`,
        [periodStart, periodEnd, operationalHours]
      ),
    ]);

    return apiSuccess({
      period: {
        date_from: dateFrom,
        date_to: dateTo,
        reporting_days: reportingDays,
        operational_hours_per_room: operationalHours,
      },
      population_note:
        "Scheduled utilization includes currently active rooms only and measures approved & completed reserved hours (not physical attendance).",
      popularity: popularityRes.rows,
      utilization: utilizationRes.rows,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
