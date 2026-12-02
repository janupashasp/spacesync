import { NextRequest } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth/session";
import { query, withTransaction } from "@/lib/database/pool";
import { apiSuccess, AppError, handleRouteError } from "@/lib/utils/api-response";
import { updateRoomSchema } from "@/lib/validations/schemas";
import type { RoomCatalogItem } from "@/types";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuth();
    const { id } = await context.params;
    const roomId = Number(id);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      throw new AppError("INVALID_ID", "Invalid room ID.", 400);
    }

    const res = await query<RoomCatalogItem>(
      `SELECT * FROM public.v_room_catalog WHERE room_id = $1`,
      [roomId]
    );

    if (!res.rows[0]) {
      throw new AppError("ROOM_NOT_FOUND", "Room not found.", 404);
    }

    return apiSuccess(res.rows[0]);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const roomId = Number(id);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      throw new AppError("INVALID_ID", "Invalid room ID.", 400);
    }

    const body = await request.json();
    const parsed = updateRoomSchema.parse(body);

    const updatedRoom = await withTransaction(async (client) => {
      // Uses transactional DB function enforcing Room lock + TC-31/TC-32 constraints
      await client.query(
        `SELECT * FROM public.update_room_safe($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          roomId,
          admin.user_id,
          parsed.building_id ?? null,
          parsed.type_id ?? null,
          parsed.room_code ?? null,
          parsed.name ?? null,
          parsed.capacity ?? null,
          parsed.description === undefined ? null : parsed.description,
          parsed.status ?? null,
        ]
      );

      // Explicit description clearing if null was intentionally sent
      if (parsed.description === null) {
        await client.query(
          `UPDATE public.rooms SET description = NULL WHERE room_id = $1`,
          [roomId]
        );
      }

      // Sync room_facilities if provided
      if (parsed.facilities !== undefined) {
        await client.query(
          `DELETE FROM public.room_facilities WHERE room_id = $1`,
          [roomId]
        );
        for (const item of parsed.facilities) {
          await client.query(
            `INSERT INTO public.room_facilities (room_id, facility_id, quantity)
             VALUES ($1, $2, $3)`,
            [roomId, item.facility_id, item.quantity]
          );
        }
      }

      const catalogRes = await client.query<RoomCatalogItem>(
        `SELECT * FROM public.v_room_catalog WHERE room_id = $1`,
        [roomId]
      );

      return catalogRes.rows[0];
    });

    return apiSuccess(updatedRoom);
  } catch (err) {
    return handleRouteError(err);
  }
}
