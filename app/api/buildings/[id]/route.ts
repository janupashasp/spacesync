import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, AppError, handleRouteError } from "@/lib/utils/api-response";
import { buildingSchema } from "@/lib/validations/schemas";
import type { Building } from "@/types";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const buildingId = Number(id);
    if (!Number.isInteger(buildingId) || buildingId <= 0) {
      throw new AppError("INVALID_ID", "Invalid building ID.", 400);
    }

    const body = await request.json();
    const parsed = buildingSchema.parse(body);

    const res = await query<Building>(
      `UPDATE public.buildings
       SET name = $1, address = $2
       WHERE building_id = $3
       RETURNING building_id, name, address`,
      [parsed.name, parsed.address, buildingId]
    );

    if (!res.rows[0]) {
      throw new AppError("NOT_FOUND", "Building not found.", 404);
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
    const buildingId = Number(id);
    if (!Number.isInteger(buildingId) || buildingId <= 0) {
      throw new AppError("INVALID_ID", "Invalid building ID.", 400);
    }

    // ON DELETE RESTRICT prevents deleting buildings still referenced by rooms
    const res = await query(
      `DELETE FROM public.buildings WHERE building_id = $1 RETURNING building_id`,
      [buildingId]
    );

    if (!res.rows[0]) {
      throw new AppError("NOT_FOUND", "Building not found.", 404);
    }
    return apiSuccess({ deleted_id: buildingId });
  } catch (err) {
    return handleRouteError(err);
  }
}
