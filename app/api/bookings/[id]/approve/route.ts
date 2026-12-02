import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, AppError, handleRouteError } from "@/lib/utils/api-response";
import type { BookingDetail } from "@/types";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    const { id } = await context.params;
    const bookingId = Number(id);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      throw new AppError("INVALID_ID", "Invalid booking ID.", 400);
    }

    // Atomic approval inside PostgreSQL function (Lock Order: Room -> Booking + GiST exclusion constraint)
    await query(`SELECT * FROM public.approve_booking($1, $2)`, [
      bookingId,
      admin.user_id,
    ]);

    const detail = await query<BookingDetail>(
      `SELECT * FROM public.v_booking_details WHERE booking_id = $1`,
      [bookingId]
    );

    return apiSuccess(detail.rows[0]);
  } catch (err) {
    return handleRouteError(err);
  }
}
