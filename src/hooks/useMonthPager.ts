import { useRef } from "react";
import type { LayoutChangeEvent } from "react-native";
import type PagerView from "react-native-pager-view";

export const CURRENT_PAGE_INDEX = 1;

export function useMonthPager(cancelDrag: () => void) {
  const ref = useRef<PagerView>(null);
  const width = useRef(0);

  function onLayout({ nativeEvent: { layout } }: LayoutChangeEvent) {
    if (layout.width <= 0 || layout.width === width.current) return;
    const resized = width.current > 0;
    width.current = layout.width;
    if (resized) {
      // The native offset still belongs to the old page width during a resize.
      cancelDrag();
      ref.current?.setPageWithoutAnimation(CURRENT_PAGE_INDEX);
    }
  }

  return { ref, onLayout, initialPage: CURRENT_PAGE_INDEX };
}
