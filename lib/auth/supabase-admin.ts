import { createClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/utils/api-response";

export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new AppError(
      "ADMIN_AUTH_NOT_CONFIGURED",
      "Set SUPABASE_SECRET_KEY (or the legacy SUPABASE_SERVICE_ROLE_KEY) on the server to manage Auth users.",
      503
    );
  }

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}
