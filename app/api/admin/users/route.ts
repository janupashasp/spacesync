import { requireAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/auth/supabase-admin";
import { query } from "@/lib/database/pool";
import { AppError, apiSuccess, handleRouteError } from "@/lib/utils/api-response";

type UserRecord = {
  user_id: string;
  name: string;
  role: "user" | "admin";
  last_seen_at: string | null;
  booking_count: number;
};

export async function GET() {
  try {
    await requireAdmin();
    const admin = createSupabaseAdminClient();

    const profiles = await query<UserRecord>(
      `SELECT u.user_id, u.name, u.role, p.last_seen_at,
              COUNT(b.booking_id)::int AS booking_count
       FROM public.users u
       LEFT JOIN public.user_presence p ON p.user_id = u.user_id
       LEFT JOIN public.bookings b ON b.user_id = u.user_id
       GROUP BY u.user_id, u.name, u.role, p.last_seen_at
       ORDER BY p.last_seen_at DESC NULLS LAST, u.name ASC`
    );

    const authUsers = [];
    for (let page = 1; ; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
      if (error) throw new AppError("AUTH_USERS_READ_FAILED", error.message, 502);
      authUsers.push(...data.users);
      if (data.users.length < 100) break;
    }

    const authById = new Map(authUsers.map((authUser) => [authUser.id, authUser]));
    const now = Date.now();
    const users = profiles.rows.flatMap((profile) => {
      const authUser = authById.get(profile.user_id);
      if (!authUser) return [];
      const lastSeenMs = profile.last_seen_at
        ? new Date(profile.last_seen_at).getTime()
        : 0;
      return [{
        id: profile.user_id,
        email: authUser.email ?? "",
        name: profile.name,
        role: profile.role,
        emailVerified: Boolean(authUser.email_confirmed_at),
        lastSignInAt: authUser.last_sign_in_at ?? null,
        lastSeenAt: profile.last_seen_at,
        online: lastSeenMs > 0 && now - lastSeenMs < 90_000,
        bookingCount: profile.booking_count,
      }];
    });

    return apiSuccess(users);
  } catch (err) {
    return handleRouteError(err);
  }
}
