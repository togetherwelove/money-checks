import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollViewInstance } from "react-native";
import { YearCalendarUi as Ui } from "../constants/yearCalendar";
import type { YearGrid } from "../utils/yearCalendar";
import {
  createYearWindow,
  monthPosition,
  updateYearPosition,
  windowStartAfterScroll,
  yearOffset,
  type YearPosition,
} from "../utils/yearCalendarWindow";

type WindowState = ReturnType<typeof createYearWindow> & { revision: number };
type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>;

export function useYearCalendarWindow(initialMonth: Date, focused: boolean) {
  const scroll = useRef<ScrollViewInstance>(null);
  const [list, setList] = useState<WindowState | null>(null);
  const position = useRef<YearPosition>({ year: initialMonth.getFullYear(), fraction: 0 });
  const targetMonth = useRef<Date | null>(initialMonth);
  const tracking = useRef(false);
  const wasFocused = useRef(focused);
  const first = list?.first;
  const years = useMemo(
    () =>
      first === undefined ? [] : Array.from({ length: Ui.yearCount }, (_, index) => first + index),
    [first],
  );

  const restore = useCallback(() => {
    if (!focused || !list) return;
    const y = yearOffset(list.grid, list.first, position.current);
    scroll.current?.scrollTo({ y, animated: false });
  }, [focused, list]);

  useLayoutEffect(() => {
    if (!focused) tracking.current = false;
    else if (!wasFocused.current) restore();
    wasFocused.current = focused;
  }, [focused, restore]);

  function reset(grid: YearGrid) {
    tracking.current = false;
    if (targetMonth.current) position.current = monthPosition(grid, targetMonth.current);
    const next = createYearWindow(grid, position.current);
    setList({ ...next, revision: (list?.revision ?? 0) + 1 });
  }

  const onScroll = (event: ScrollEvent) => {
    if (!focused || !list) return;
    const { y } = event.nativeEvent.contentOffset;
    // Detaching and reattaching a native scroll view can report a spurious zero.
    if (!tracking.current) {
      if (y === 0 && yearOffset(list.grid, list.first, position.current) > 0) restore();
      return;
    }
    targetMonth.current = null;
    updateYearPosition(position.current, list.grid, list.first, y);
    const visibleYear = position.current.year;
    if (visibleYear === list.visibleYear) return;
    // Native maintainVisibleContentPosition keeps the same keyed year under the finger.
    setList({ ...list, visibleYear, first: windowStartAfterScroll(list.first, visibleYear) });
  };

  function scrollToMonth(month: Date, animated: boolean) {
    if (!focused || !list) return;
    tracking.current = false;
    targetMonth.current = month;
    const year = month.getFullYear();
    if (
      Math.abs(year - list.visibleYear) > Ui.adjacentYears ||
      windowStartAfterScroll(list.first, year) !== list.first
    ) {
      reset(list.grid);
      return;
    }
    position.current = monthPosition(list.grid, month);
    const y = yearOffset(list.grid, list.first, position.current);
    setList({ ...list, visibleYear: year });
    scroll.current?.scrollTo({ y, animated });
  }

  return {
    list,
    position,
    years,
    scroll,
    reset,
    restore,
    scrollToMonth,
    onScroll,
    onScrollBeginDrag: () => {
      tracking.current = focused;
    },
    onMomentumScrollEnd: (event: ScrollEvent) => {
      onScroll(event);
      tracking.current = false;
    },
  };
}
