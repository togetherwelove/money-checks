import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { Linking } from "react-native";

import { logAppError } from "../lib/logAppError";
import {
  type LedgerWidgetDeepLinkAction,
  resolveLedgerWidgetDeepLinkAction,
} from "../lib/widgetDeepLinks";

type UseLedgerWidgetDeepLinksOptions = {
  enabled: boolean;
  deferOpen?: boolean;
  onOpenClipboardImport: (signal: AbortSignal) => Promise<void>;
  onOpenEntry: () => void;
};

// The launch URL belongs to the app launch, even if the signed-in tree remounts.
let initialAction: Promise<LedgerWidgetDeepLinkAction | null> | undefined;
let launchHandled = false;

async function readInitialAction() {
  try {
    return resolveLedgerWidgetDeepLinkAction(await Linking.getInitialURL());
  } catch {
    logAppError("LedgerWidget", { step: "read_initial_widget_link" });
    return null;
  }
}

export function useLedgerWidgetDeepLinks(options: UseLedgerWidgetDeepLinksOptions) {
  const handlers = useRef(options);
  handlers.current = options;
  const pending = useRef<LedgerWidgetDeepLinkAction | null>(null);
  const clipboardRequest = useRef<AbortController | null>(null);
  const dispatch = useCallback((action: LedgerWidgetDeepLinkAction) => {
    clipboardRequest.current?.abort();
    clipboardRequest.current = null;
    // Keep only the latest tap while another native sheet owns presentation.
    if (handlers.current.deferOpen) {
      pending.current = action;
      return;
    }
    pending.current = null;
    if (action === "clipboard") {
      const request = new AbortController();
      clipboardRequest.current = request;
      void handlers.current
        .onOpenClipboardImport(request.signal)
        .catch(() => {
          if (!request.signal.aborted) logAppError("LedgerWidget", { step: "import_clipboard" });
        })
        .finally(() => {
          if (clipboardRequest.current === request) clipboardRequest.current = null;
        });
    } else handlers.current.onOpenEntry();
  }, []);

  useLayoutEffect(() => {
    if (!options.enabled || options.deferOpen) return;
    if (pending.current) dispatch(pending.current);
    return () => {
      clipboardRequest.current?.abort();
      clipboardRequest.current = null;
    };
  }, [options.enabled, options.deferOpen, dispatch]);

  useEffect(() => {
    if (!options.enabled) return;

    let active = true;
    const open = (action: LedgerWidgetDeepLinkAction | null) => {
      if (!active || !action) return;
      // A live tap takes precedence over a launch URL that is still resolving.
      launchHandled = true;
      dispatch(action);
    };

    const subscription = Linking.addEventListener("url", ({ url }) => {
      open(resolveLedgerWidgetDeepLinkAction(url));
    });
    if (!launchHandled) {
      initialAction ??= readInitialAction();
      void initialAction.then((action) => {
        if (!active || launchHandled) return;
        launchHandled = true;
        open(action);
      });
    }
    return () => {
      active = false;
      subscription.remove();
    };
  }, [options.enabled, dispatch]);
}
