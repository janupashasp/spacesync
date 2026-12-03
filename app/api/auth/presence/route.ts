import { requireAuth } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { apiSuccess, handleRouteError } from "@/lib/utils/api-response";

export async function POST() {
  try {
    const user = await requireAuth();
    await query(
      `INSERT INTO public.user_presence (user_id, last_seen_at)
       VALUES ($1, NOW())
       ON CONFLICT (user_id) DO UPDATE SET last_seen_at = NOW()`,
      [user.user_id]
    );
    return apiSuccess({ recorded: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
