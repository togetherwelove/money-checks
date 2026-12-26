import { useEffect, useReducer, useState } from "react";
import { AppState } from "react-native";
import { PromotionConfig } from "../constants/appPromotions";
import { type ChatGptConnection, fetchChatGptConnection } from "../lib/chatGptConnection";
import { runStartupCheck } from "../lib/startupCheck";
import type { LedgerAppScreen } from "../types/app";

const checking: ChatGptConnection = { status: "checking" };
const free: ChatGptConnection = { status: "free" };

export function useChatGptConnection(
  userId: string,
  isPlusActive: boolean,
  screen: LedgerAppScreen,
  checkPromotion = false,
) {
  const inspecting =
    screen === "account" || screen === "subscription" || screen === "chatgpt-connection";
  const enabled = isPlusActive && (checkPromotion || inspecting);
  const timeout = inspecting ? undefined : PromotionConfig.requestTimeoutMs;
  const [snapshot, setSnapshot] = useState<{
    userId: string;
    connection: ChatGptConnection;
  } | null>(null);
  const [revision, refresh] = useReducer((value: number) => value + 1, 0);

  useEffect(() => {
    if (!enabled) return;
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => listener.remove();
  }, [enabled]);

  useEffect(() => {
    setSnapshot(null);
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    void runStartupCheck(fetchChatGptConnection, signal, timeout)
      .catch((): ChatGptConnection => ({ status: "error" }))
      .then((connection) => {
        if (!signal.aborted) setSnapshot({ userId, connection });
      });
    return () => controller.abort();
  }, [enabled, userId, revision, timeout]);

  const connection = !isPlusActive
    ? free
    : enabled && snapshot?.userId === userId
      ? snapshot.connection
      : checking;
  return { connection, refresh };
}
