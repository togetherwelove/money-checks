import { useEffect, useRef, useState } from "react";

import type { SignUpCaptchaChallengeHandle } from "../components/authScreen/SignUpCaptchaChallenge";
import { EmailAuthCopy } from "../constants/emailAuth";
import { EmailOtpTiming } from "../constants/emailOtp";
import { normalizeEmail } from "../lib/auth/emailPasswordAuth";
import {
  isRecoveryEmailValid,
  recoveryCooldownSeconds,
  requestEmailPasswordReset,
  verifyPasswordRecovery,
  type VerifiedRecovery,
} from "../lib/auth/passwordReset";
import { recoveryFailure } from "../lib/auth/recovery/errors";
import type { RecoveryLink } from "./usePasswordRecoveryRedirect";

const copy = EmailAuthCopy.passwordReset;
type Step = "request" | "sent" | "link" | "password" | "complete";
type Action = "send" | "link" | "update" | "finish";
type Status = { message: string; retry?: Action };

type PasswordResetOptions = {
  initialEmail: string;
  link: RecoveryLink | null;
  onComplete: (email: string) => Promise<void>;
};

export function usePasswordReset({ initialEmail, link, onComplete }: PasswordResetOptions) {
  const captchaRef = useRef<SignUpCaptchaChallengeHandle>(null);
  const recovery = useRef<VerifiedRecovery | null>(null);
  const handledLink = useRef<RecoveryLink | null>(null);
  const mounted = useRef(true);
  const locked = useRef(false);
  const [step, setStep] = useState<Step>(link ? "link" : "request");
  const [busy, setBusy] = useState<Action | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [email, setEmail] = useState(initialEmail);
  const [remaining, setRemaining] = useState(recoveryCooldownSeconds);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      void recovery.current?.close();
    };
  }, []);

  const showCooldown = remaining > 0 && (step === "request" || step === "sent");
  useEffect(() => {
    if (!showCooldown) return;
    const timer = setInterval(
      () => setRemaining(recoveryCooldownSeconds()),
      EmailOtpTiming.resendTimerIntervalMs,
    );
    return () => clearInterval(timer);
  }, [showCooldown]);

  function requestAgain(message?: string) {
    void recovery.current?.close();
    recovery.current = null;
    setStep("request");
    setRemaining(recoveryCooldownSeconds());
    setStatus(message ? { message } : null);
  }

  async function run(action: Action, task: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(action);
    setStatus(null);
    try {
      await task();
    } catch (error) {
      if (!mounted.current) return;
      const failure = recoveryFailure(error);
      if (failure === "network" || failure === "limited") {
        setStatus({
          message: failure === "network" ? copy.networkError : copy.rateLimited,
          retry: action,
        });
      } else if (action === "link") {
        requestAgain(copy.expired);
      } else if (action === "update" && failure === "expired") {
        requestAgain(copy.expiredSession);
      } else if (failure === "samePassword" || failure === "weakPassword") {
        setStatus({ message: copy[failure] });
      } else {
        setStatus({
          message: failure === "captcha" ? copy.captchaError : copy.errorFallback,
          retry: action,
        });
      }
    } finally {
      locked.current = false;
      if (mounted.current) {
        setRemaining(recoveryCooldownSeconds());
        setBusy(null);
      }
    }
  }

  function send() {
    if (!isRecoveryEmailValid(email)) {
      setStatus({ message: copy.invalidEmail });
      return;
    }
    if (recoveryCooldownSeconds()) return;
    return run("send", async () => {
      const captcha = await captchaRef.current?.requestToken().catch(() => null);
      if (!mounted.current) return;
      if (!captcha) {
        setStatus({ message: copy.captchaError, retry: "send" });
        return;
      }
      await requestEmailPasswordReset(email, captcha);
      if (!mounted.current) return;
      setEmail(normalizeEmail(email));
      setStep("sent");
    });
  }

  function verifyLink() {
    return run("link", async () => {
      if (!link?.tokenHash) return requestAgain(copy.expired);
      setStep("link");
      const verified = await verifyPasswordRecovery(link.tokenHash);
      if (!mounted.current) return verified.close();
      recovery.current = verified;
      setEmail(verified.email);
      setStep("password");
    });
  }

  useEffect(() => {
    if (!link || busy || handledLink.current === link) return;
    handledLink.current = link;
    if (!recovery.current) void verifyLink();
  }, [link, busy]);

  async function finish(verifiedEmail: string) {
    setStep("complete");
    try {
      await onComplete(verifiedEmail);
    } catch {
      if (mounted.current) setStatus({ message: copy.signOutError, retry: "finish" });
    }
  }

  function update(password: string) {
    return run("update", async () => {
      const verified = recovery.current;
      if (!verified) return requestAgain(copy.expiredSession);
      await verified.updatePassword(password);
      if (mounted.current) await finish(verified.email);
    });
  }

  return {
    busy,
    captchaRef,
    email,
    remaining,
    status,
    step,
    send,
    update,
    changeEmail(value: string) {
      setEmail(value);
      setStatus(null);
    },
    editEmail: () => requestAgain(),
    retryLink: verifyLink,
    retryFinish: () => run("finish", () => finish(email)),
  };
}
