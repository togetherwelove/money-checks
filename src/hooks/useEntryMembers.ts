import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { fetchLedgerBookMembers } from "../lib/ledgerBooks";
import { logAppError } from "../lib/logAppError";
import { runStartupCheck } from "../lib/startupCheck";
import type { LedgerBookMember } from "../types/ledgerBookMember";

const empty: LedgerBookMember[] = [];
type Result = { bookId: string; userId: string; members: LedgerBookMember[] | null };

export function useEntryMembers(bookId: string | null, userId: string, visible: boolean) {
  const [result, setResult] = useState<Result>();
  const [attempt, setAttempt] = useState(0);
  const retryMembers = useCallback(() => setAttempt((value) => value + 1), []);
  const wasVisible = useRef(visible);

  // Preload for duplicate and clipboard actions, which can run before the sheet opens.
  useEffect(() => {
    setResult(undefined);
    if (!bookId) return;
    const controller = new AbortController();
    void runStartupCheck((signal) => fetchLedgerBookMembers(bookId, signal), controller.signal)
      .then((members) => {
        if (controller.signal.aborted) return;
        const hasAccess = members.some((member) => member.userId === userId);
        setResult({ bookId, userId, members: hasAccess ? members : null });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        logAppError("EntryComposer", error, { step: "load_members" });
        setResult({ bookId, userId, members: null });
      });
    return () => controller.abort();
  }, [bookId, userId, attempt]);

  const current = result?.bookId === bookId && result.userId === userId ? result : undefined;
  const membersFailed = current?.members === null;
  useEffect(() => {
    const opened = visible && !wasVisible.current;
    wasVisible.current = visible;
    if (!membersFailed || !visible) return;
    if (opened) {
      retryMembers();
      return;
    }
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") retryMembers();
    });
    return () => subscription.remove();
  }, [membersFailed, visible, retryMembers]);

  return {
    members: current?.members ?? empty,
    membersLoading: Boolean(bookId) && !current,
    membersFailed,
    retryMembers,
  };
}
