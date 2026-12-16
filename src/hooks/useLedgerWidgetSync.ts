import { useEffect, useRef } from "react";

import { LedgerQueryConfig } from "../constants/ledgerQueries";
import { logAppError } from "../lib/logAppError";
import {
  clearLedgerWidgetSummary,
  isLedgerWidgetSupported,
  updateLedgerWidgetSummary,
} from "../lib/nativeWidget";
import { registerLedgerWidgetNotificationSync } from "../lib/widgetNotificationSync";
import { storeActiveLedgerWidgetBookId } from "../lib/widgetPushPayload";
import { fetchLedgerWidgetSummary, selectWidgetMonthEntries } from "../lib/widgetSummary";
import type { LedgerEntry } from "../types/ledger";
import { toIsoDate } from "../utils/calendar";

type WidgetRequest = {
  bookId: string | null;
  today: string;
  entries: readonly LedgerEntry[];
  controller: AbortController | null;
  timer: ReturnType<typeof setTimeout> | null;
};

function cancelWidgetRead(request: WidgetRequest | null) {
  if (!request) return;
  if (request.timer !== null) clearTimeout(request.timer);
  request.controller?.abort();
}

function sameWidgetEntries(previous: readonly LedgerEntry[], next: readonly LedgerEntry[]) {
  return (
    previous.length === next.length &&
    previous.every((entry, index) => {
      const other = next[index];
      return (
        entry === other ||
        (entry.id === other.id &&
          entry.date === other.date &&
          entry.type === other.type &&
          entry.amount === other.amount &&
          entry.content === other.content)
      );
    })
  );
}

export function useLedgerWidgetSync(activeBookId: string | null, entries: LedgerEntry[]) {
  const latest = useRef<WidgetRequest | null>(null);
  const today = isLedgerWidgetSupported ? toIsoDate(new Date()) : null;
  useEffect(() => {
    if (!isLedgerWidgetSupported) return;
    const unsubscribe = registerLedgerWidgetNotificationSync();
    return () => {
      cancelWidgetRead(latest.current);
      latest.current = null;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!today) return;
    const previous = latest.current;
    const monthEntries = selectWidgetMonthEntries(entries, today);
    if (
      previous?.bookId === activeBookId &&
      previous.today === today &&
      (previous.timer !== null || sameWidgetEntries(previous.entries, monthEntries))
    ) {
      previous.entries = monthEntries;
      return;
    }

    cancelWidgetRead(previous);
    const request: WidgetRequest = {
      bookId: activeBookId,
      entries: monthEntries,
      today,
      controller: null,
      timer: null,
    };
    latest.current = request;
    const handleFailure = () => {
      if (latest.current !== request) return;
      latest.current = null;
      // Native errors can include serialized entries. Only log the operation.
      logAppError("LedgerWidgetSync", { step: "sync_widget_summary" });
    };
    try {
      if (previous?.bookId !== activeBookId) storeActiveLedgerWidgetBookId(activeBookId);
    } catch {
      handleFailure();
      return;
    }
    if (!activeBookId) {
      void clearLedgerWidgetSummary().catch(handleFailure);
      return;
    }

    // Keep the first deadline even if more rows arrive during bootstrap.
    request.timer = setTimeout(async () => {
      request.timer = null;
      if (latest.current !== request) return;
      request.controller = new AbortController();
      try {
        const summary = await fetchLedgerWidgetSummary(
          activeBookId,
          today,
          request.controller.signal,
        );
        request.controller = null;
        if (latest.current === request) await updateLedgerWidgetSummary(summary);
      } catch {
        handleFailure();
      }
    }, LedgerQueryConfig.widgetRefreshDelayMs);
  }, [activeBookId, entries, today]);
}
