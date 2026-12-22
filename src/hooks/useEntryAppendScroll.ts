import { useIsFocused } from "@react-navigation/native";
import { useCallback, useLayoutEffect, useRef } from "react";
import type { ScrollViewInstance } from "react-native";

type EndAnchor = { entryCount: number | null; offset: number | null };

export function useEntryAppendScroll(
  scope: string,
  isLoading: boolean,
  entryCount: number,
  hasClipboardSuggestion = false,
) {
  const ref = useRef<ScrollViewInstance>(null);
  const focused = useIsFocused();
  const anchor = useRef<EndAnchor | null>(null);
  const cancelPendingScroll = useCallback(() => {
    anchor.current = null;
  }, []);

  useLayoutEffect(() => {
    anchor.current = focused ? { entryCount: null, offset: null } : null;
    return cancelPendingScroll;
  }, [scope, focused, cancelPendingScroll]);

  const alignToEnd = useCallback(() => {
    const current = anchor.current;
    const list = ref.current;
    if (!current || !list) return;
    // Late footer and calendar measurements can still change the available height.
    // A refresh or a changed set of entries must not restart the initial positioning.
    if (current.entryCount !== null && (isLoading || current.entryCount !== entryCount)) {
      cancelPendingScroll();
      return;
    }
    if (isLoading || (!entryCount && !hasClipboardSuggestion)) return;

    const { clientHeight, scrollHeight } = list;
    if (clientHeight <= 0 || scrollHeight <= 0) return;
    const offset = Math.max(0, scrollHeight - clientHeight);
    if (current.offset === offset) return;
    current.entryCount = entryCount;
    current.offset = offset;
    if (offset > 0) list.scrollToEnd({ animated: false });
  }, [cancelPendingScroll, isLoading, entryCount, hasClipboardSuggestion]);

  useLayoutEffect(alignToEnd, [scope, focused, alignToEnd]);

  return {
    ref,
    cancelPendingScroll,
    onLayout: alignToEnd,
    onContentSizeChange: alignToEnd,
    onScrollBeginDrag: cancelPendingScroll,
    onTouchStart: cancelPendingScroll,
  };
}
