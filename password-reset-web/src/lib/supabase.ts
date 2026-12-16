import { createClient } from "@supabase/supabase-js";

import { RECOVERY_TYPE, readRecoveryToken } from "../../../src/lib/auth/recovery/token";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error("Supabase public configuration is missing.");
}

const { auth } = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
});

type RecoveryProof = { token_hash: string } | { access_token: string; refresh_token: string };

function takeRecoveryProof(): RecoveryProof | null {
  if (typeof window === "undefined") return null;
  const url = new URL(window.location.href);
  if (url.hash || url.search) {
    window.history.replaceState(window.history.state, "", url.pathname);
  }
  const hash = readRecoveryToken(url);
  if (hash) return { token_hash: hash };

  // Links sent before the template switch used Supabase's implicit redirect.
  const params = new URLSearchParams(url.hash.slice(1));
  const access = params.get("access_token");
  const refresh = params.get("refresh_token");
  if (
    !url.search &&
    !params.has("token_hash") &&
    params.get("type") === RECOVERY_TYPE &&
    access &&
    refresh
  ) {
    return { access_token: access, refresh_token: refresh };
  }
  return null;
}

let proof = takeRecoveryProof();
let verified = false;

export function hasRecoveryProof() {
  return !!proof || verified;
}

// Only consume the one-time secret on explicit submit, never on a mail preview.
export async function updateRecoveryPassword(password: string) {
  if (proof) {
    const { data, error } =
      "token_hash" in proof
        ? await auth.verifyOtp({ token_hash: proof.token_hash, type: RECOVERY_TYPE })
        : await auth.setSession(proof);
    if (error) throw error;
    verified = !!data.session?.access_token;
    proof = null;
  }
  if (!verified) throw { code: "otp_expired" };
  const { error } = await auth.updateUser({ password });
  if (error) throw error;
  verified = false;
  await auth.signOut({ scope: "global" }).catch(() => undefined);
}
