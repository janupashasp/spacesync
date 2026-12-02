import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, AppError, handleRouteError } from "@/lib/utils/api-response";
import { roomTypeSchema } from "@/lib/validations/schemas";
import type { RoomType } from "@/types";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const typeId = Number(id);
    if (!Number.isInteger(typeId) || typeId <= 0) {
      throw new AppError("INVALID_ID", "Invalid room type ID.", 400);
    }

    const body = await request.json();
    const parsed = roomTypeSchema.parse(body);

    const res = await query<RoomType>(
      `UPDATE public.room_types
       SET type_name = $1
       WHERE type_id = $2
       RETURNING type_id, type_name`,
      [parsed.type_name, typeId]
    );

    if (!res.rows[0]) {
      throw new AppError("NOT_FOUND", "Room type not found.", 404);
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
    const typeId = Number(id);
    if (!Number.isInteger(typeId) || typeId <= 0) {
      throw new AppError("INVALID_ID", "Invalid room type ID.", 400);
    }

    const res = await query(
      `DELETE FROM public.room_types WHERE type_id = $1 RETURNING type_id`,
      [typeId]
    );

    if (!res.rows[0]) {
      throw new AppError("NOT_FOUND", "Room type not found.", 404);
    }
    return apiSuccess({ deleted_id: typeId });
  } catch (err) {
    return handleRouteError(err);
  }
}
