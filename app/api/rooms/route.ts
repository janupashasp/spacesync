import { NextRequest } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth/session";
import { query, withTransaction } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";
import { createRoomSchema } from "@/lib/validations/schemas";
import type { RoomCatalogItem } from "@/types";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = request.nextUrl;
    const search = searchParams.get("search")?.trim() || "";
    const buildingId = searchParams.get("buildingId");
    const typeId = searchParams.get("typeId");
    const minCapacity = searchParams.get("minCapacity");
    const statusParam = searchParams.get("status");
    const includeInactive =
      user.role === "admin" && searchParams.get("includeInactive") === "true";

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (statusParam === "active" || statusParam === "inactive") {
      params.push(statusParam);
      conditions.push(`status = $${params.length}`);
    } else if (!includeInactive && user.role !== "admin") {
      // Regular users browse active rooms by default unless explicitly viewing catalog
      // Still allow viewing status in catalog, but prioritize active first
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(name ILIKE $${params.length} OR room_code ILIKE $${params.length} OR building_name ILIKE $${params.length})`
      );
    }

    if (buildingId && Number.isInteger(Number(buildingId))) {
      params.push(Number(buildingId));
      conditions.push(`building_id = $${params.length}`);
    }

    if (typeId && Number.isInteger(Number(typeId))) {
      params.push(Number(typeId));
      conditions.push(`type_id = $${params.length}`);
    }

    if (minCapacity && Number.isInteger(Number(minCapacity)) && Number(minCapacity) > 0) {
      params.push(Number(minCapacity));
      conditions.push(`capacity >= $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await query<RoomCatalogItem>(
      `SELECT *
       FROM public.v_room_catalog
       ${whereClause}
       ORDER BY (status = 'inactive') ASC, building_name ASC, room_code ASC`,
      params
    );

    return apiSuccess(result.rows);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    const body = await request.json();
    const parsed = createRoomSchema.parse(body);

    const createdRoom = await withTransaction(async (client) => {
      const insertRes = await client.query<{ room_id: number }>(
        `INSERT INTO public.rooms (building_id, type_id, room_code, name, capacity, description, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING room_id`,
        [
          parsed.building_id,
          parsed.type_id,
          parsed.room_code,
          parsed.name,
          parsed.capacity,
          parsed.description,
          parsed.status,
        ]
      );

      const roomId = insertRes.rows[0].room_id;

      for (const item of parsed.facilities) {
        await client.query(
          `INSERT INTO public.room_facilities (room_id, facility_id, quantity)
           VALUES ($1, $2, $3)`,
          [roomId, item.facility_id, item.quantity]
        );
      }

      const catalogRes = await client.query<RoomCatalogItem>(
        `SELECT * FROM public.v_room_catalog WHERE room_id = $1`,
        [roomId]
      );

      return catalogRes.rows[0];
    });

    return apiSuccess(createdRoom, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
