import { supabase } from "../supabase";

export async function signInWithWebProvider(provider: "google" | "apple") {
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: globalThis.location.origin + "/" },
  });
  if (error) throw error;
}
