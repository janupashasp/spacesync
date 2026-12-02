import { NextRequest } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";
import { roomTypeSchema } from "@/lib/validations/schemas";
import type { RoomType } from "@/types";

export async function GET() {
  try {
    await requireAuth();
    const res = await query<RoomType>(
      `SELECT
          rt.type_id,
          rt.type_name,
          COUNT(r.room_id)::INTEGER AS room_count
       FROM public.room_types rt
       LEFT JOIN public.rooms r ON r.type_id = rt.type_id
       GROUP BY rt.type_id, rt.type_name
       ORDER BY rt.type_name ASC`
    );
    return apiSuccess(res.rows);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = roomTypeSchema.parse(body);

    const res = await query<RoomType>(
      `INSERT INTO public.room_types (type_name)
       VALUES ($1)
       RETURNING type_id, type_name, 0::INTEGER AS room_count`,
      [parsed.type_name]
    );
    return apiSuccess(res.rows[0], 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
