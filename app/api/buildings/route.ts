import { NextRequest } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";
import { buildingSchema } from "@/lib/validations/schemas";
import type { Building } from "@/types";

export async function GET() {
  try {
    await requireAuth();
    const res = await query<Building>(
      `SELECT
          b.building_id,
          b.name,
          b.address,
          COUNT(r.room_id)::INTEGER AS room_count
       FROM public.buildings b
       LEFT JOIN public.rooms r ON r.building_id = b.building_id
       GROUP BY b.building_id, b.name, b.address
       ORDER BY b.name ASC`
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
    const parsed = buildingSchema.parse(body);

    const res = await query<Building>(
      `INSERT INTO public.buildings (name, address)
       VALUES ($1, $2)
       RETURNING building_id, name, address, 0::INTEGER AS room_count`,
      [parsed.name, parsed.address]
    );
    return apiSuccess(res.rows[0], 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
