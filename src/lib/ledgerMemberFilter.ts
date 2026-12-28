import { DELETED_MEMBER_DISPLAY_NAME } from "../constants/ledgerDisplay";
import type { LedgerEntrySummaryRow } from "../types/supabase";
import { resolveLedgerEntryTargetMemberId } from "./ledgerEntryMetadata";

export const MEMBER_ID_PREFIX = "id:";

export function ledgerMemberKey(id: string | null | undefined, name: string) {
  return id ? `${MEMBER_ID_PREFIX}${id}` : `name:${name}`;
}

export function matchesLedgerMember(row: LedgerEntrySummaryRow, memberKeys?: readonly string[]) {
  if (!memberKeys?.length) return true;
  const id = resolveLedgerEntryTargetMemberId(row);
  // When both IDs are missing the report groups entries by their displayed name.
  const name = row.target_member_display_name?.trim() || DELETED_MEMBER_DISPLAY_NAME;
  return memberKeys.includes(ledgerMemberKey(id, name));
}
