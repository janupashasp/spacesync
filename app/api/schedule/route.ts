import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import {
  APP_TIMEZONE,
  buildWibTimestamp,
  getTodayWibDate,
  shiftDateString,
} from "@/lib/constants/schedule";
import { query } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";
import { dateStringSchema } from "@/lib/validations/schemas";
import type {
  DailyScheduleResponse,
  PublicTimelineBlock,
  RoomCatalogItem,
} from "@/types";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = request.nextUrl;
    const rawDate = searchParams.get("date") || getTodayWibDate();
    const date = dateStringSchema.parse(rawDate);
    const buildingId = searchParams.get("buildingId");
    const typeId = searchParams.get("typeId");

    const dayStart = buildWibTimestamp(date, "00:00");
    const nextDayStart = buildWibTimestamp(shiftDateString(date, 1), "00:00");

    const roomConds = [`status = 'active'`];
    const roomParams: unknown[] = [];

    if (buildingId && Number.isInteger(Number(buildingId))) {
      roomParams.push(Number(buildingId));
      roomConds.push(`building_id = $${roomParams.length}`);
    }
    if (typeId && Number.isInteger(Number(typeId))) {
      roomParams.push(Number(typeId));
      roomConds.push(`type_id = $${roomParams.length}`);
    }

    const [roomsRes, blocksRes] = await Promise.all([
      query<RoomCatalogItem>(
        `SELECT *
         FROM public.v_room_catalog
         WHERE ${roomConds.join(" AND ")}
         ORDER BY building_name ASC, room_code ASC`,
        roomParams
      ),
      // PRD Section 16.2 & TC-35: NEVER expose private purpose or other users' identity
      query<PublicTimelineBlock>(
        `SELECT
            booking_id,
            room_id,
            start_time,
            end_time,
            status,
            (user_id = $3) AS is_own_booking
         FROM public.bookings
         WHERE status IN ('approved', 'completed')
           AND start_time < $2
           AND end_time > $1
         ORDER BY room_id ASC, start_time ASC`,
        [dayStart, nextDayStart, user.user_id]
      ),
    ]);

    const payload: DailyScheduleResponse = {
      date,
      operating_hours: {
        start: "08:00",
        end: "18:00",
        timezone: APP_TIMEZONE,
      },
      rooms: roomsRes.rows,
      blocks: blocksRes.rows,
    };

    return apiSuccess(payload);
  } catch (err) {
    return handleRouteError(err);
  }
}
