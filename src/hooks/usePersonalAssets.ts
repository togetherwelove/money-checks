import { useCallback, useEffect, useRef, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { AppState } from "react-native";
import { AssetCopy } from "../constants/assets";
import { fetchPersonalAssets } from "../lib/personalAssets";
import { fetchLedgerBookMembers } from "../lib/ledgerBooks";
import type { LedgerBookMember } from "../types/ledgerBookMember";
import type { AssetPortfolio } from "../types/asset";

const emptyPortfolio: AssetPortfolio = { assets: [], valuations: [] };
const emptyMembers: LedgerBookMember[] = [];

export function usePersonalAssets(bookId: string | null) {
  const focused = useIsFocused();
  const [snapshot, setSnapshot] = useState({
    bookId,
    portfolio: emptyPortfolio,
    members: emptyMembers,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    if (!bookId) return;
    const request = ++generation.current;
    setLoading(true);
    setError(null);
    try {
      const [portfolio, members] = await Promise.all([
        fetchPersonalAssets(bookId),
        fetchLedgerBookMembers(bookId),
      ]);
      if (request === generation.current) setSnapshot({ bookId, portfolio, members });
    } catch {
      if (request === generation.current) setError(AssetCopy.loadError);
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [bookId]);
  useEffect(() => {
    if (!focused || !bookId) return;
    void refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      generation.current++;
      subscription.remove();
    };
  }, [focused, bookId, refresh]);
  return {
    portfolio: snapshot.bookId === bookId ? snapshot.portfolio : emptyPortfolio,
    members: snapshot.bookId === bookId ? snapshot.members : emptyMembers,
    loading: Boolean(bookId) && loading,
    error: bookId ? error : null,
    refresh,
  };
}
