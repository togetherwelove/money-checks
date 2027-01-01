import { useEffect, useMemo, useState } from "react";
import { AllEntriesFilterCopy } from "../constants/allEntries";
import type { LedgerBookMember } from "../types/ledgerBookMember";
import type { ReportMember } from "../constants/allEntries";
import { AppMessages } from "../constants/messages";
import { fetchLedgerBookMembers } from "../lib/ledgerBooks";
import { ledgerMemberKey } from "../lib/ledgerMemberFilter";
import { logAppError } from "../lib/logAppError";

function memberOption({ userId, displayName }: LedgerBookMember, currentUserId: string) {
  return {
    key: ledgerMemberKey(userId, displayName),
    label:
      userId === currentUserId
        ? `${displayName} ${AppMessages.accountMemberSelfSuffix}`
        : displayName,
  };
}

type MemberOptions = {
  bookId: string;
  members: ReportMember[];
  status: "loading" | "ready" | "failed";
  profiles?: readonly LedgerBookMember[];
};

export function useAllEntriesMembers(
  bookId: string | null,
  currentUserId: string,
  visible: boolean,
  reportMembers: readonly ReportMember[] | undefined,
  selectedKeys: readonly string[],
  bookMembers?: readonly LedgerBookMember[],
) {
  const [result, setResult] = useState<MemberOptions>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!bookId || !visible) return;
    const controller = new AbortController();
    // Keep the report selection editable even if a person has since left the book.
    setResult((current) => {
      const pinned = new Map(reportMembers?.map((member) => [member.key, member]));
      const previous = current?.bookId === bookId ? current : undefined;
      // A shortcut may have been chosen before the full filter has ever opened.
      for (const profile of bookMembers ?? []) {
        const member = memberOption(profile, currentUserId);
        if (selectedKeys.includes(member.key)) pinned.set(member.key, member);
      }
      for (const member of previous?.members ?? []) {
        if (selectedKeys.includes(member.key)) pinned.set(member.key, member);
      }
      return {
        bookId,
        members: [...pinned.values()],
        status: "loading",
        profiles: previous?.profiles,
      };
    });
    void fetchLedgerBookMembers(bookId, controller.signal)
      .then((profiles) => {
        if (controller.signal.aborted) return;
        setResult((current) => {
          const members = new Map(current?.members.map((member) => [member.key, member]));
          for (const profile of profiles) {
            const member = memberOption(profile, currentUserId);
            members.set(member.key, member);
          }
          return { bookId, members: [...members.values()], status: "ready", profiles };
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        logAppError("AllEntriesScreen", error, { step: "load_members" });
        setResult((current) => current && { ...current, status: "failed" });
      });
    return () => controller.abort();
  }, [bookId, currentUserId, visible, reportMembers, selectedKeys, attempt, bookMembers]);

  const current = result?.bookId === bookId ? result : undefined;
  // Reuse the composer's book-scoped profiles. Opening the full sheet refreshes them.
  const active = current?.profiles ?? bookMembers;
  const shortcuts = useMemo(() => {
    if (!active || active.length < 2 || !active.some(({ userId }) => userId === currentUserId))
      return;
    return [
      { key: ledgerMemberKey(currentUserId, ""), label: AllEntriesFilterCopy.myEntries },
      ...active
        .filter(({ userId }) => userId !== currentUserId)
        .map(({ userId, displayName }) => ({
          key: ledgerMemberKey(userId, displayName),
          label: displayName,
        })),
    ];
  }, [active, currentUserId]);
  // Preserve independent removal for multiple selections and historical report members.
  const canSwitch =
    selectedKeys.length === 0 ||
    (selectedKeys.length === 1 && shortcuts?.some(({ key }) => key === selectedKeys[0]));
  return {
    members: current?.members ?? reportMembers,
    shortcuts: canSwitch ? shortcuts : undefined,
    status: current?.status,
    retry: () => setAttempt((value) => value + 1),
  };
}
