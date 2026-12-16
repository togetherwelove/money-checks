import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";

import { LedgerQueryConfig, LedgerRealtimeConfig } from "../constants/ledgerQueries";
import type { LedgerEntryRow } from "../types/supabase";
import { subscribeInForeground } from "./foregroundChannel";

export type LedgerEntryRealtimePayload = RealtimePostgresChangesPayload<Record<string, unknown>>;

type LedgerEntryRealtimeSubscriptionParams = {
  bookId: string;
  channelScope: string;
  onChange: (payload: LedgerEntryRealtimePayload) => void;
  onPause?: () => void;
  onResync?: () => void;
};

export function subscribeToLedgerEntryChanges({
  bookId,
  channelScope,
  onChange,
  onPause,
  onResync,
}: LedgerEntryRealtimeSubscriptionParams): () => void {
  const topic = `${LedgerRealtimeConfig.ledgerEntriesChannelPrefix}-${channelScope}-${bookId}`;
  return subscribeInForeground(topic, (channel, isCurrent, resumed) => {
    // A prompt join covers the resume gap. Still refresh if Realtime is unavailable.
    const fallback =
      resumed && onResync ? setTimeout(onResync, LedgerQueryConfig.realtimeRefreshDelayMs) : null;
    const cancelFallback = () => {
      if (fallback !== null) clearTimeout(fallback);
    };
    channel
      .on(
        LedgerRealtimeConfig.postgresChangesEvent,
        {
          event: LedgerRealtimeConfig.ledgerEntriesAllEvents,
          schema: LedgerRealtimeConfig.publicSchema,
          table: LedgerRealtimeConfig.ledgerEntriesTable,
          filter: `${LedgerRealtimeConfig.ledgerEntriesBookIdFilterColumn}=eq.${bookId}`,
        },
        (payload) => {
          if (isCurrent()) onChange(payload as LedgerEntryRealtimePayload);
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED" && isCurrent()) {
          cancelFallback();
          onResync?.();
        }
      });
    return () => {
      cancelFallback();
      onPause?.();
    };
  });
}

export function resolveDeletedLedgerEntryId(payload: LedgerEntryRealtimePayload): string | null {
  const deletedRow = payload.old as Partial<Record<string, unknown>>;
  return typeof deletedRow.id === "string" ? deletedRow.id : null;
}

export function resolveChangedLedgerEntryRow(payload: LedgerEntryRealtimePayload): LedgerEntryRow {
  return payload.new as LedgerEntryRow;
}
