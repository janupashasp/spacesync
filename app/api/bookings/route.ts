import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { buildWibTimestamp, shiftDateString } from "@/lib/constants/schedule";
import { query } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";
import { createBookingSchema, dateStringSchema } from "@/lib/validations/schemas";
import type { BookingDetail } from "@/types";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = request.nextUrl;

    const scope = searchParams.get("scope");
    const status = searchParams.get("status");
    const roomId = searchParams.get("roomId");
    const buildingId = searchParams.get("buildingId");
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");

    const conditions: string[] = [];
    const params: unknown[] = [];

    // Regular users ALWAYS see only their own bookings (BR-04, TC-27).
    // Admins see all bookings unless scope=mine is explicitly requested.
    if (user.role !== "admin" || scope === "mine") {
      params.push(user.user_id);
      conditions.push(`user_id = $${params.length}`);
    }

    if (
      status &&
      ["pending", "approved", "rejected", "cancelled", "completed"].includes(status)
    ) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    if (roomId && Number.isInteger(Number(roomId))) {
      params.push(Number(roomId));
      conditions.push(`room_id = $${params.length}`);
    }

    if (buildingId && Number.isInteger(Number(buildingId))) {
      params.push(Number(buildingId));
      conditions.push(`building_id = $${params.length}`);
    }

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

    const res = await query<BookingDetail>(
      `SELECT *
       FROM public.v_booking_details
       ${whereClause}
       ORDER BY start_time DESC, booking_id DESC
       LIMIT 200`,
      params
    );

    return apiSuccess(res.rows);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await request.json();
    const parsed = createBookingSchema.parse(body);

    const startTs = buildWibTimestamp(parsed.date, parsed.start_time);
    const endTs = buildWibTimestamp(parsed.date, parsed.end_time);

    const createdRes = await query<{ booking_id: number }>(
      `SELECT booking_id FROM public.create_booking($1, $2, $3, $4, $5, $6)`,
      [
        user.user_id,
        parsed.room_id,
        startTs,
        endTs,
        parsed.participants,
        parsed.purpose,
      ]
    );

    const detailRes = await query<BookingDetail>(
      `SELECT * FROM public.v_booking_details WHERE booking_id = $1`,
      [createdRes.rows[0].booking_id]
    );

    return apiSuccess(detailRes.rows[0], 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
