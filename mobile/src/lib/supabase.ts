import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "@/lib/mobile-config";

const { url: supabaseUrl, key: supabasePublishableKey } = getSupabaseConfig();

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    flowType: "pkce",
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
  },
});
