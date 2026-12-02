import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, AppError, handleRouteError } from "@/lib/utils/api-response";
import type { BookingDetail } from "@/types";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const bookingId = Number(id);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      throw new AppError("INVALID_ID", "Invalid booking ID.", 400);
    }

    const res = await query<BookingDetail>(
      `SELECT * FROM public.v_booking_details WHERE booking_id = $1`,
      [bookingId]
    );

    const booking = res.rows[0];
    if (!booking) {
      throw new AppError("BOOKING_NOT_FOUND", "Booking not found.", 404);
    }

    // BR-04 & TC-27: Only owner or administrator may inspect private booking details
    if (user.role !== "admin" && booking.user_id !== user.user_id) {
      throw new AppError(
        "FORBIDDEN",
        "You do not have permission to view this booking.",
        403
      );
    }

    return apiSuccess(booking);
  } catch (err) {
    return handleRouteError(err);
  }
}
