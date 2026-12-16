import { useEffect, useState } from "react";

import { fetchLedgerBookTotalSummary } from "../lib/ledgerBookSummary";
import { logAppError } from "../lib/logAppError";
import type { LedgerTotalSummary } from "../types/ledger";

type LedgerBookTotalSummaryState = {
  isLoadingTotalSummary: boolean;
  totalLedgerSummary: LedgerTotalSummary | null;
};

export function useLedgerBookTotalSummary(
  bookId: string | null,
  isEnabled: boolean,
  refreshKey: number,
  dateFrom?: string | null,
  dateTo?: string | null,
): LedgerBookTotalSummaryState {
  const [totalLedgerSummary, setTotalLedgerSummary] = useState<LedgerTotalSummary | null>(null);
  const [isLoadingTotalSummary, setIsLoadingTotalSummary] = useState(false);

  useEffect(() => {
    if (!bookId || !isEnabled) {
      setTotalLedgerSummary(null);
      setIsLoadingTotalSummary(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingTotalSummary(true);

    void fetchLedgerBookTotalSummary(bookId, { dateFrom, dateTo, signal: controller.signal })
      .then((nextSummary) => {
        if (!controller.signal.aborted) {
          setTotalLedgerSummary(nextSummary);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setTotalLedgerSummary(null);

        logAppError("LedgerBookTotalSummary", error, {
          bookId,
          dateFrom,
          dateTo,
          step: "fetch_ledger_book_total_summary",
        });
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingTotalSummary(false);
        }
      });

    return () => controller.abort();
  }, [bookId, dateFrom, dateTo, isEnabled, refreshKey]);

  return {
    isLoadingTotalSummary,
    totalLedgerSummary,
  };
}
