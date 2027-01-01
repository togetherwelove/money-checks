import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import { startForegroundCheck } from "../lib/foregroundStartup";
import { supabase } from "../lib/supabase";
import { type SessionState, createResolvedSessionState, loadInitialSession } from "./sessionState";

export function useSupabaseSession(): SessionState & { retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [sessionState, setSessionState] = useState<SessionState>({
    errorMessage: null,
    isLoading: true,
    session: null,
  });

  useEffect(() => {
    let isMounted = true;
    let hasResolvedSession = false;
    const stopCheck = startForegroundCheck(async (signal) => {
      const nextState = await loadInitialSession(() => supabase.auth.getSession(), signal);
      if (signal.aborted) return;
      hasResolvedSession = !nextState.errorMessage;
      setSessionState(nextState);
    });

    const syncAutoRefresh = (appState: typeof AppState.currentState) => {
      if (appState === "active") {
        void supabase.auth.startAutoRefresh();
        return;
      }

      void supabase.auth.stopAutoRefresh();
    };

    const appStateSubscription = AppState.addEventListener("change", syncAutoRefresh);
    syncAutoRefresh(AppState.currentState);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted || !hasResolvedSession || _event === "INITIAL_SESSION") {
        return;
      }
      setSessionState(createResolvedSessionState(session));
    });

    return () => {
      isMounted = false;
      stopCheck();
      appStateSubscription.remove();
      void supabase.auth.stopAutoRefresh();
      subscription.unsubscribe();
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setSessionState({ errorMessage: null, isLoading: true, session: null });
    setAttempt((value) => value + 1);
  }, []);

  return { ...sessionState, retry };
}
