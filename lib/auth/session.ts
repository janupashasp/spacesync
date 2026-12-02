import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import { query } from "@/lib/database/pool";
import { AppError } from "@/lib/utils/api-response";
import type { UserProfile } from "@/types";

/**
 * Verifies the active Supabase Auth session server-side and loads the authoritative
 * user profile and role from PostgreSQL public.users.
 * Never trusts client-supplied role values.
 */
export async function getCurrentUser(): Promise<UserProfile | null> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const result = await query<{
    user_id: string;
    name: string;
    role: "user" | "admin";
    created_at: string;
  }>(
    `SELECT user_id, name, role, created_at FROM public.users WHERE user_id = $1`,
    [user.id]
  );

  let row = result.rows[0];

  // Ensure profile exists if auth user was created before trigger ran; ALWAYS defaults to 'user'
  if (!row) {
    const fallbackName =
      (typeof user.user_metadata?.name === "string" && user.user_metadata.name.trim()) ||
      user.email?.split("@")[0] ||
      "SpaceSync User";
    const inserted = await query<{
      user_id: string;
      name: string;
      role: "user" | "admin";
      created_at: string;
    }>(
      `INSERT INTO public.users (user_id, name, role)
       VALUES ($1, $2, 'user')
       ON CONFLICT (user_id) DO UPDATE SET name = public.users.name
       RETURNING user_id, name, role, created_at`,
      [user.id, fallbackName.slice(0, 100)]
    );
    row = inserted.rows[0];
  }

  return {
    user_id: row.user_id,
    email: user.email ?? "",
    name: row.name,
    role: row.role,
    created_at: row.created_at,
  };
}

export async function requireAuth(): Promise<UserProfile> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AppError("UNAUTHENTICATED", "Authentication is required.", 401);
  }
  return user;
}

export async function requireAdmin(): Promise<UserProfile> {
  const user = await requireAuth();
  if (user.role !== "admin") {
    throw new AppError(
      "FORBIDDEN",
      "Administrator privileges are required for this action.",
      403
    );
  }
  return user;
}
