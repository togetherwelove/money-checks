import { createClient } from "@supabase/supabase-js";
import { validate as validateEmail } from "email-validator";

import { AppLinks } from "../../constants/appLinks";
import { AuthRequirements } from "../../constants/authRequirements";
import { EmailOtpTiming } from "../../constants/emailOtp";
import { supabase, supabasePublishableKey, supabaseUrl } from "../supabase";
import { supabaseFetchWithClockSkewRetry } from "../supabaseFetch";
import { calculateRemainingEmailOtpCooldownSeconds } from "./emailOtpCooldown";
import { normalizeEmail } from "./emailPasswordAuth";
import { isPasswordValid } from "./passwordValidation";
import { RECOVERY_TYPE } from "./recovery/token";

type RecoveryProof = { email: string; token: string } | { token_hash: string };
export type VerifiedRecovery = Awaited<ReturnType<typeof verifyPasswordRecovery>>;

const accountSpecificErrors = new Set([
  "user_not_found",
  "email_not_confirmed",
  "user_banned",
  "over_email_send_rate_limit",
]);
const expiredRecovery = { code: "otp_expired" };
let nextRequestAt = 0;

export function isRecoveryEmailValid(email: string) {
  return validateEmail(normalizeEmail(email));
}

export function recoveryCooldownSeconds() {
  return calculateRemainingEmailOtpCooldownSeconds(nextRequestAt, Date.now());
}

export async function requestEmailPasswordReset(email: string, captchaToken: string) {
  if (!isRecoveryEmailValid(email)) throw { code: "email_address_invalid" };
  if (!captchaToken) throw { code: "captcha_failed" };
  if (recoveryCooldownSeconds()) throw { code: "over_request_rate_limit" };

  const { error } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email), {
    captchaToken,
    redirectTo: AppLinks.passwordResetUrl,
  });
  // An address-specific refusal must have the same UI and cooldown as a sent email.
  if (error && !accountSpecificErrors.has(error.code ?? "")) {
    if (error.status === 429) nextRequestAt = Date.now() + EmailOtpTiming.recoveryResendCooldownMs;
    throw error;
  }
  nextRequestAt = Date.now() + EmailOtpTiming.recoveryResendCooldownMs;
}

export async function verifyPasswordRecovery(proof: RecoveryProof) {
  if (
    "token" in proof &&
    (!isRecoveryEmailValid(proof.email) ||
      proof.token.length !== AuthRequirements.emailOtpLength ||
      !/^\d+$/.test(proof.token))
  ) {
    throw expiredRecovery;
  }

  // verifyOtp signs its client in. Never let it unlock the ledger or persist a recovery session.
  const { auth } = createClient(supabaseUrl, supabasePublishableKey, {
    auth: {
      storageKey: "password-recovery",
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
    global: { fetch: supabaseFetchWithClockSkewRetry },
  });
  // The SDK can attach a visibility listener even when automatic refresh is disabled.
  await auth.initialize();
  await auth.stopAutoRefresh();
  const { data, error } = await auth.verifyOtp({
    type: RECOVERY_TYPE,
    ...("token_hash" in proof
      ? { token_hash: proof.token_hash }
      : { email: normalizeEmail(proof.email), token: proof.token }),
  });
  if (error) throw error;
  const { session } = data;
  let closed = false;
  async function close(scope: "local" | "global" = "local") {
    if (closed) return;
    closed = true;
    await auth.signOut({ scope }).catch(() => undefined);
  }

  if (!session?.access_token || !session.user?.email) {
    if (session) await close();
    throw expiredRecovery;
  }

  return {
    email: session.user.email,
    close,
    async updatePassword(password: string) {
      if (closed || (session.expires_at && Date.now() >= session.expires_at * 1000))
        throw expiredRecovery;
      if (!isPasswordValid(password)) throw { code: "weak_password" };
      const { error } = await auth.updateUser({ password });
      if (error) throw error;
      await close("global");
    },
  };
}
