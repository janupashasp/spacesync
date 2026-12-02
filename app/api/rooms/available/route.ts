import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { buildWibTimestamp } from "@/lib/constants/schedule";
import { query } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";
import { roomSearchSchema } from "@/lib/validations/schemas";
import type { AvailableRoomItem } from "@/types";

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const { searchParams } = request.nextUrl;

    const facilityRaw = searchParams.get("facilityIds");
    const facilityIds = facilityRaw
      ? facilityRaw
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
          .map(Number)
      : [];

    const parsed = roomSearchSchema.parse({
      date: searchParams.get("date"),
      startTime: searchParams.get("startTime"),
      endTime: searchParams.get("endTime"),
      participants: searchParams.get("participants") ?? "1",
      buildingId: searchParams.get("buildingId") || undefined,
      typeId: searchParams.get("typeId") || undefined,
      facilityIds,
    });

    const startTs = buildWibTimestamp(parsed.date, parsed.startTime);
    const endTs = buildWibTimestamp(parsed.date, parsed.endTime);

    const res = await query<AvailableRoomItem>(
      `SELECT *
       FROM public.find_available_rooms($1, $2, $3, $4::bigint[], $5, $6)`,
      [
        parsed.participants,
        startTs,
        endTs,
        parsed.facilityIds,
        parsed.buildingId ?? null,
        parsed.typeId ?? null,
      ]
    );

    return apiSuccess({
      query: {
        date: parsed.date,
        startTime: parsed.startTime,
        endTime: parsed.endTime,
        participants: parsed.participants,
        buildingId: parsed.buildingId ?? null,
        typeId: parsed.typeId ?? null,
        facilityIds: parsed.facilityIds,
      },
      rooms: res.rows,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
