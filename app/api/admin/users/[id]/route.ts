import { requireAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/auth/supabase-admin";
import { query } from "@/lib/database/pool";
import { AppError, apiSuccess, handleRouteError } from "@/lib/utils/api-response";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getUserId(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    throw new AppError("INVALID_USER_ID", "Invalid user ID.", 400);
  }
  return id;
}

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const id = await getUserId(context);
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.auth.admin.updateUserById(id, {
      email_confirm: true,
    });
    if (error) throw new AppError("USER_VERIFY_FAILED", error.message, 422);
    return apiSuccess({ id: data.user.id, emailVerified: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const adminUser = await requireAdmin();
    const id = await getUserId(context);
    if (id === adminUser.user_id) {
      throw new AppError("SELF_DELETE_FORBIDDEN", "You cannot delete your own account.", 409);
    }

    const target = await query<{ role: "user" | "admin"; booking_count: number }>(
      `SELECT u.role, COUNT(b.booking_id)::int AS booking_count
       FROM public.users u
       LEFT JOIN public.bookings b ON b.user_id = u.user_id
       WHERE u.user_id = $1
       GROUP BY u.user_id`,
      [id]
    );
    if (!target.rows[0]) {
      throw new AppError("USER_NOT_FOUND", "User not found.", 404);
    }
    if (target.rows[0].booking_count > 0) {
      throw new AppError(
        "USER_HAS_BOOKINGS",
        "This account has booking history and cannot be deleted. Keep the account to preserve reservation records.",
        409
      );
    }
    if (target.rows[0].role === "admin") {
      const admins = await query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM public.users WHERE role = 'admin'`
      );
      if (admins.rows[0].count <= 1) {
        throw new AppError("LAST_ADMIN", "The last administrator account cannot be deleted.", 409);
      }
    }

    const { error } = await createSupabaseAdminClient().auth.admin.deleteUser(id);
    if (error) throw new AppError("USER_DELETE_FAILED", error.message, 422);
    return apiSuccess({ deleted: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
