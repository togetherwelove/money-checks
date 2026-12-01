import { hCaptchaLoader } from "@hcaptcha/loader";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { SignUpCaptchaChallengeHandle } from "./SignUpCaptchaChallenge";

export type { SignUpCaptchaChallengeHandle } from "./SignUpCaptchaChallenge";

const siteKey = process.env.EXPO_PUBLIC_HCAPTCHA_SITE_KEY;

export const SignUpCaptchaChallenge = forwardRef<SignUpCaptchaChallengeHandle>(
  function SignUpCaptchaChallenge(_, ref) {
    const container = useRef<HTMLDivElement>(null);
    const cleanup = useRef<() => void>(undefined);
    const widget = useRef<Promise<{ execute: () => Promise<string> }>>(undefined);
    useEffect(() => () => cleanup.current?.(), []);

    useImperativeHandle(ref, () => ({
      async requestToken() {
        if (!siteKey) throw new Error("CAPTCHA 설정을 확인해 주세요.");
        widget.current ??= hCaptchaLoader({ sentry: false })
          .then((api) => {
            if (!container.current) throw new Error("CAPTCHA 화면이 닫혔어요.");
            const id = api.render(container.current, { sitekey: siteKey, size: "invisible" });
            cleanup.current = () => api.remove(id);
            return {
              async execute() {
                try {
                  const { response } = await api.execute(id, { async: true });
                  return response;
                } finally {
                  if (container.current) api.reset(id);
                }
              },
            };
          })
          .catch((error: unknown) => {
            widget.current = undefined;
            throw error;
          });
        return (await widget.current).execute();
      },
    }));
    return <div ref={container} />;
  },
);
