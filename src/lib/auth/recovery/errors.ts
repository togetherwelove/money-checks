type RecoveryFailure =
  | "network"
  | "limited"
  | "captcha"
  | "expired"
  | "samePassword"
  | "weakPassword"
  | "unknown";

export function recoveryFailure(error: unknown): RecoveryFailure {
  const { code, name, status } = (error ?? {}) as { code?: string; name?: string; status?: number };
  if (code === "captcha_failed") return "captcha";
  if (code === "same_password") return "samePassword";
  if (code === "weak_password") return "weakPassword";
  if (
    status === 429 ||
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit"
  ) {
    return "limited";
  }
  if (
    name === "AuthRetryableFetchError" ||
    name === "TypeError" ||
    status === 0 ||
    (status && status >= 500)
  ) {
    return "network";
  }
  if (
    status === 401 ||
    status === 403 ||
    code === "otp_expired" ||
    code === "bad_jwt" ||
    code === "session_expired" ||
    code === "session_not_found" ||
    code === "refresh_token_not_found" ||
    name === "AuthSessionMissingError"
  ) {
    return "expired";
  }
  return "unknown";
}
