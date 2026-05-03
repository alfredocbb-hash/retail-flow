import { createStart } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";

const fetchWithSupabaseAuth: typeof fetch = async (input, init = {}) => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const headers = new Headers(init.headers);

  if (token && !headers.has("authorization")) {
    headers.set("authorization", `Bearer ${token}`);
  }

  return fetch(input, { ...init, headers });
};

export const startInstance = createStart(() => ({
  serverFns: {
    fetch: fetchWithSupabaseAuth,
  },
}));