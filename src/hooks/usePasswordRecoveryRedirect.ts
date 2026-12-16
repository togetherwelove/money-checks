import { useEffect, useState } from "react";
import { Linking } from "react-native";

import { AppLinks } from "../constants/appLinks";
import { readRecoveryToken } from "../lib/auth/recovery/token";

export type RecoveryLink = { tokenHash: string | null };
type RecoveryStart = { email: string; link: RecoveryLink | null };

const recoveryRoutes = [
  new URL(AppLinks.passwordResetUrl),
  new URL(AppLinks.passwordResetSchemeUrl),
];

export function parsePasswordRecoveryLink(raw: string): RecoveryLink | null {
  try {
    const url = new URL(raw);
    if (
      url.username ||
      url.password ||
      !recoveryRoutes.some(
        (route) =>
          route.protocol === url.protocol &&
          route.host === url.host &&
          route.pathname === url.pathname,
      )
    )
      return null;
    return { tokenHash: readRecoveryToken(url) };
  } catch {
    return null;
  }
}

export function usePasswordRecoveryRedirect() {
  const [start, setStart] = useState<RecoveryStart | null>(null);

  useEffect(() => {
    let acceptInitial = true;
    const handleLink = (url: string) => {
      const link = parsePasswordRecoveryLink(url);
      if (!link) return;
      acceptInitial = false;
      setStart((current) =>
        current?.link?.tokenHash === link.tokenHash
          ? current
          : { email: current?.email ?? "", link },
      );
    };
    const subscription = Linking.addEventListener("url", ({ url }) => handleLink(url));
    void Linking.getInitialURL()
      .then((url) => {
        if (acceptInitial && url) handleLink(url);
      })
      .catch(() => undefined);
    return () => {
      acceptInitial = false;
      subscription.remove();
    };
  }, []);

  return {
    start,
    open: (email: string) => setStart({ email, link: null }),
    close: () => setStart(null),
  };
}
