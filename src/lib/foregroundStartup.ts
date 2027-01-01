import { AppState } from "react-native";

// A notification can start JS while the keychain is still waiting for the app to become active.
export function startForegroundCheck(check: (signal: AbortSignal) => Promise<void>) {
  let pending: AbortController | undefined;
  const onChange = (state: typeof AppState.currentState) => {
    if (state !== "active") {
      pending?.abort();
      pending = undefined;
      return;
    }
    if (pending) return;

    const controller = new AbortController();
    pending = controller;
    void check(controller.signal).finally(() => {
      if (!controller.signal.aborted) subscription.remove();
    });
  };

  const subscription = AppState.addEventListener("change", onChange);
  onChange(AppState.currentState);
  return () => {
    subscription.remove();
    pending?.abort();
  };
}
