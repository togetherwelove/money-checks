import { useEffect, useState } from "react";
import type { ReportMember } from "../constants/allEntries";
import { AppMessages } from "../constants/messages";
import { fetchLedgerBookMembers } from "../lib/ledgerBooks";
import { ledgerMemberKey } from "../lib/ledgerMemberFilter";
import { logAppError } from "../lib/logAppError";

type MemberOptions = {
  bookId: string;
  members: ReportMember[];
  status: "loading" | "ready" | "failed";
};

export function useAllEntriesMembers(
  bookId: string | null,
  currentUserId: string,
  visible: boolean,
  reportMembers: readonly ReportMember[] | undefined,
  selectedKeys: readonly string[],
) {
  const [result, setResult] = useState<MemberOptions>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!bookId || !visible) return;
    const controller = new AbortController();
    // Keep the report selection editable even if a person has since left the book.
    setResult((current) => {
      const pinned = new Map(reportMembers?.map((member) => [member.key, member]));
      if (current?.bookId === bookId) {
        for (const member of current.members) {
          if (selectedKeys.includes(member.key)) pinned.set(member.key, member);
        }
      }
      return { bookId, members: [...pinned.values()], status: "loading" };
    });
    void fetchLedgerBookMembers(bookId, controller.signal)
      .then((profiles) => {
        if (controller.signal.aborted) return;
        setResult((current) => {
          const members = new Map(current?.members.map((member) => [member.key, member]));
          for (const { userId, displayName } of profiles) {
            const key = ledgerMemberKey(userId, displayName);
            const label =
              userId === currentUserId
                ? `${displayName} ${AppMessages.accountMemberSelfSuffix}`
                : displayName;
            members.set(key, { key, label });
          }
          return { bookId, members: [...members.values()], status: "ready" };
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        logAppError("AllEntriesScreen", error, { step: "load_members" });
        setResult((current) => current && { ...current, status: "failed" });
      });
    return () => controller.abort();
  }, [bookId, currentUserId, visible, reportMembers, selectedKeys, attempt]);

  const current = result?.bookId === bookId ? result : undefined;
  return {
    members: current?.members ?? reportMembers,
    status: current?.status,
    retry: () => setAttempt((value) => value + 1),
  };
}
