import { useCallback, useLayoutEffect, useMemo, useState } from "react";

type SheetPhase = "closed" | "open" | "closing";

type SheetSession = {
  phase: SheetPhase;
  committedOpen: boolean;
  mounted: boolean;
  afterDismiss?: () => void;
};

// A keyed modal can unmount without firing its native dismissal callback.
export function useSheetTransition(ownerKey?: string) {
  const session = useMemo<SheetSession>(
    () => ({ phase: "closed", committedOpen: false, mounted: true }),
    [ownerKey],
  );
  const [view, setView] = useState<{ session: SheetSession; phase: SheetPhase } | null>(null);
  const phase = view?.session === session ? view.phase : "closed";
  useLayoutEffect(() => {
    session.mounted = true;
    return () => {
      session.mounted = false;
      session.afterDismiss = undefined;
    };
  }, [session]);
  useLayoutEffect(() => {
    if (phase !== "closing") session.committedOpen = phase === "open";
  }, [session, phase]);
  const updatePhase = useCallback(
    (next: SheetPhase) => {
      if (!session.mounted || session.phase === next) return;
      session.phase = next;
      setView(next === "closed" ? null : { session, phase: next });
    },
    [session],
  );
  const setOpen = useCallback(
    (open: boolean) => {
      if (!session.mounted) return;
      if (open && session.phase === "closing") {
        session.afterDismiss = () => updatePhase("open");
      } else if (open) updatePhase("open");
      else if (session.phase === "open") updatePhase(session.committedOpen ? "closing" : "closed");
    },
    [session, updatePhase],
  );
  const closeAfterDismiss = useCallback(
    (action: () => void) => {
      if (!session.mounted) return;
      if (session.phase === "closed" || (session.phase === "open" && !session.committedOpen)) {
        updatePhase("closed");
        action();
        return;
      }
      session.afterDismiss = action;
      if (session.phase === "open") updatePhase("closing");
    },
    [session, updatePhase],
  );
  const onDismiss = useCallback(() => {
    if (!session.mounted || session.phase !== "closing") return;
    const action = session.afterDismiss;
    session.afterDismiss = undefined;
    updatePhase("closed");
    action?.();
  }, [session, updatePhase]);
  return {
    isOpen: phase === "open",
    isPresented: phase !== "closed",
    setOpen,
    closeAfterDismiss,
    onDismiss,
  };
}
