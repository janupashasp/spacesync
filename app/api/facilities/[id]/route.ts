import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, AppError, handleRouteError } from "@/lib/utils/api-response";
import { facilitySchema } from "@/lib/validations/schemas";
import type { Facility } from "@/types";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const facilityId = Number(id);
    if (!Number.isInteger(facilityId) || facilityId <= 0) {
      throw new AppError("INVALID_ID", "Invalid facility ID.", 400);
    }

    const body = await request.json();
    const parsed = facilitySchema.parse(body);

    const res = await query<Facility>(
      `UPDATE public.facilities
       SET facility_name = $1
       WHERE facility_id = $2
       RETURNING facility_id, facility_name`,
      [parsed.facility_name, facilityId]
    );

    if (!res.rows[0]) {
      throw new AppError("NOT_FOUND", "Facility not found.", 404);
    }
    return apiSuccess(res.rows[0]);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const facilityId = Number(id);
    if (!Number.isInteger(facilityId) || facilityId <= 0) {
      throw new AppError("INVALID_ID", "Invalid facility ID.", 400);
    }

    const res = await query(
      `DELETE FROM public.facilities WHERE facility_id = $1 RETURNING facility_id`,
      [facilityId]
    );

    if (!res.rows[0]) {
      throw new AppError("NOT_FOUND", "Facility not found.", 404);
    }
    return apiSuccess({ deleted_id: facilityId });
  } catch (err) {
    return handleRouteError(err);
  }
}
