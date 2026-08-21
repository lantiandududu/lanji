import "server-only";

import { createClient, type User } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicConfig() !== null;
}

export async function verifySupabaseRequestUser(request: Request): Promise<User | null> {
  const config = getSupabasePublicConfig();
  if (!config) return null;

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;
  const token = authorization.slice("Bearer ".length).trim();
  if (!token) return null;

  const supabase = createClient(config.url, config.publishableKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
  const { data, error } = await supabase.auth.getUser(token);
  return error ? null : data.user;
}
