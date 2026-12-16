import type { RealtimeChannel } from "@supabase/supabase-js";
import { AppState } from "react-native";

import { supabase } from "./supabase";

let channelSequence = 0;

// Only use for views that reload their snapshot after a gap in delivery.
export function subscribeInForeground(
  topic: string,
  subscribe: (channel: RealtimeChannel, isCurrent: () => boolean, resumed: boolean) => () => void,
) {
  let disposed = false;
  let release: (() => void) | null = null;

  function start(resumed: boolean) {
    // Supabase can return a channel whose asynchronous leave is still pending.
    const channel = supabase.channel(`${topic}-${++channelSequence}`);
    let current = true;
    const cancel = subscribe(channel, () => current, resumed);
    release = () => {
      current = false;
      cancel();
      void supabase.removeChannel(channel);
    };
  }

  if (AppState.currentState !== "background") start(false);
  const listener = AppState.addEventListener("change", (state) => {
    if (disposed) return;
    if (state === "background") {
      release?.();
      release = null;
    } else if (state === "active" && !release) {
      start(true);
    }
  });
  return () => {
    disposed = true;
    listener.remove();
    release?.();
    release = null;
  };
}
