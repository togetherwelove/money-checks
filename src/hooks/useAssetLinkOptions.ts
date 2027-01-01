import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { runStartupCheck } from "../lib/startupCheck";
import { type AssetQueryScope, fetchPersonalAssets } from "../lib/personalAssets";
import type { AssetPortfolio } from "../types/asset";

const empty: AssetPortfolio = { assets: [], valuations: [], movements: [] };
type Result = {
  bookId: string;
  scope: AssetQueryScope;
  revision: number;
  portfolio: AssetPortfolio | null;
};

export function useAssetLinkOptions(
  bookId?: string,
  enabled = true,
  scope: AssetQueryScope = "full",
) {
  const [snapshot, setSnapshot] = useState<Result>();
  const [revision, setRevision] = useState(0);
  const retry = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    if (!bookId || !enabled) {
      setSnapshot(undefined);
      return;
    }
    const controller = new AbortController();
    const finish = (portfolio: AssetPortfolio | null) => {
      if (!controller.signal.aborted) setSnapshot({ bookId, scope, revision, portfolio });
    };
    void runStartupCheck(
      (signal) => fetchPersonalAssets(bookId, scope, signal),
      controller.signal,
    ).then(finish, () => finish(null));
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") retry();
    });
    return () => {
      controller.abort();
      subscription.remove();
    };
  }, [bookId, enabled, scope, revision, retry]);
  const current =
    enabled &&
    snapshot &&
    snapshot.bookId === bookId &&
    snapshot.scope === scope &&
    snapshot.revision === revision
      ? snapshot
      : undefined;
  return {
    portfolio: current?.portfolio ?? empty,
    loading: enabled && Boolean(bookId) && !current,
    error: current?.portfolio === null,
    retry,
  };
}
