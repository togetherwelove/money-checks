import "react-native-url-polyfill/auto";

import { createClient } from "@supabase/supabase-js";

import { authStorage } from "./supabaseStorage";
import { supabaseFetchWithClockSkewRetry } from "./supabaseFetch";

export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: "implicit",
    storage: authStorage,
  },
  global: {
    fetch: supabaseFetchWithClockSkewRetry,
  },
});
