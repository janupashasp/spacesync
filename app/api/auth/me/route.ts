import { requireAuth } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";
import { updateProfileSchema } from "@/lib/validations/schemas";

export async function GET() {
  try {
    const user = await requireAuth();
    return apiSuccess(user);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireAuth();
    const body = await request.json();
    // Explicitly ignore any role field — users can NEVER escalate their own role (TC-04)
    const parsed = updateProfileSchema.parse(body);

    const res = await query<{
      user_id: string;
      name: string;
      role: "user" | "admin";
      created_at: string;
    }>(
      `UPDATE public.users
       SET name = $1
       WHERE user_id = $2
       RETURNING user_id, name, role, created_at`,
      [parsed.name, user.user_id]
    );

    return apiSuccess({
      ...res.rows[0],
      email: user.email,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
