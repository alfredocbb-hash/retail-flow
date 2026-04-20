import { supabase } from "@/integrations/supabase/client";

/**
 * Returns headers object including the current auth Bearer token,
 * so server functions protected by `requireSupabaseAuth` can be called.
 */
export async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}
