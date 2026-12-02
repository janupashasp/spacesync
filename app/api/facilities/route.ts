import { NextRequest } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";
import { facilitySchema } from "@/lib/validations/schemas";
import type { Facility } from "@/types";

export async function GET() {
  try {
    await requireAuth();
    const res = await query<Facility>(
      `SELECT
          f.facility_id,
          f.facility_name,
          COUNT(rf.room_id)::INTEGER AS room_count
       FROM public.facilities f
       LEFT JOIN public.room_facilities rf ON rf.facility_id = f.facility_id
       GROUP BY f.facility_id, f.facility_name
       ORDER BY f.facility_name ASC`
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
    const parsed = facilitySchema.parse(body);

    const res = await query<Facility>(
      `INSERT INTO public.facilities (facility_name)
       VALUES ($1)
       RETURNING facility_id, facility_name, 0::INTEGER AS room_count`,
      [parsed.facility_name]
    );
    return apiSuccess(res.rows[0], 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
