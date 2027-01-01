import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type ScrollViewInstance,
  type ScrollViewProps,
} from "react-native";
import { FrequentEntryDrag as Drag } from "../../constants/frequentEntries";
import type { FrequentEntry } from "../../lib/frequentEntries";
import {
  frequentEntryPosition,
  frequentEntryScrollStep,
  type RowBounds,
} from "./frequentEntryPositions";

type Preview = { from: number; to: number; offset: Animated.Value; height: number };
type Gesture = {
  preview: Preview;
  rows: RowBounds[];
  startY: number;
  startX: number;
  startTime: number;
  scrollStart: number;
  y: number;
  moved: boolean;
  timer?: ReturnType<typeof setInterval>;
};

export function useFrequentEntryDrag(items: readonly FrequentEntry[], open: boolean) {
  const bounds = useMemo(() => new Map<string, RowBounds>(), []);
  const scroll = useRef<ScrollViewInstance>(null);
  const viewport = useRef({ top: 0, height: 0, contentHeight: 0, y: 0 });
  const current = useRef<Gesture | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);

  const cancel = useCallback(() => {
    if (!current.current) return;
    clearInterval(current.current.timer);
    current.current = null;
    setPreview(null);
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      bounds.clear();
      viewport.current.y = 0;
    }
    return cancel;
  }, [cancel, bounds, items, open]);

  function start(index: number, { nativeEvent }: GestureResponderEvent) {
    if (!open || current.current || nativeEvent.touches.length !== 1) return;
    const rows: RowBounds[] = [];
    for (const item of items) {
      const row = bounds.get(item.id);
      if (!row) return;
      rows.push(row);
    }
    const lifted = {
      from: index,
      to: index,
      offset: new Animated.Value(0),
      height: rows[index].height,
    };
    const gesture: Gesture = {
      rows,
      preview: lifted,
      startY: nativeEvent.pageY,
      startX: nativeEvent.pageX,
      startTime: nativeEvent.timestamp,
      scrollStart: viewport.current.y,
      y: nativeEvent.pageY,
      moved: false,
    };
    current.current = gesture;
    setPreview(lifted);
    scroll.current?.measure((_x, _y, _width, height, _pageX, top) => {
      if (current.current === gesture) Object.assign(viewport.current, { top, height });
    });
  }

  function update(gesture: Gesture, autoScroll = false) {
    if (current.current !== gesture) return;
    const view = viewport.current;
    const { from, offset } = gesture.preview;
    const step = frequentEntryScrollStep(gesture.y, view.top, view.height);
    if (autoScroll && step) {
      const y = Math.max(0, Math.min(view.contentHeight - view.height, view.y + step));
      if (view.y !== y) {
        view.y = y;
        scroll.current?.scrollTo({ y, animated: false });
      }
    }
    const dy = gesture.y - gesture.startY + view.y - gesture.scrollStart;
    const position = frequentEntryPosition(gesture.rows, from, dy);
    offset.setValue(position.offset);
    if (position.to !== gesture.preview.to) {
      gesture.preview = { ...gesture.preview, to: position.to };
      setPreview(gesture.preview);
    }
    const canScroll =
      step < 0
        ? view.y > 0 && position.offset > position.min
        : step > 0 && view.y + view.height < view.contentHeight && position.offset < position.max;
    if (canScroll && gesture.timer === undefined) {
      gesture.timer = setInterval(() => update(gesture, true), Drag.scrollIntervalMs);
    } else if (!canScroll && gesture.timer !== undefined) {
      clearInterval(gesture.timer);
      gesture.timer = undefined;
    }
  }

  function move({ nativeEvent }: GestureResponderEvent) {
    const gesture = current.current;
    if (!gesture) return;
    if (nativeEvent.touches.length > 1) return cancel();
    gesture.y = nativeEvent.pageY;
    if (
      !gesture.moved &&
      Math.hypot(gesture.y - gesture.startY, nativeEvent.pageX - gesture.startX) <
        Drag.moveThreshold
    )
      return;
    gesture.moved = true;
    update(gesture);
  }

  function release(event: GestureResponderEvent, onHold: () => void, onMove: (to: number) => void) {
    move(event);
    const gesture = current.current;
    if (!gesture) return;
    const { from, to } = gesture.preview;
    cancel();
    if (from !== to) onMove(to);
    else if (!gesture.moved && event.nativeEvent.timestamp - gesture.startTime >= Drag.holdMs)
      onHold();
  }

  const scrollProps: ScrollViewProps = {
    scrollEnabled: !preview,
    scrollEventThrottle: Drag.scrollIntervalMs,
    onScroll: ({ nativeEvent }) => {
      if (!current.current) viewport.current.y = nativeEvent.contentOffset.y;
    },
    onContentSizeChange: (_, height) => {
      viewport.current.contentHeight = height;
    },
    onLayout: cancel,
  };

  return {
    preview,
    scroll,
    scrollProps,
    measure(id: string, { nativeEvent: { layout } }: LayoutChangeEvent) {
      bounds.set(id, layout);
    },
    handle(index: number, onHold: () => void, onMove: (to: number) => void) {
      return {
        onStartShouldSetResponder: () => open,
        onResponderGrant: (event: GestureResponderEvent) => {
          start(index, event);
          // Keep Android's native scroll responder off a drag that starts on the handle.
          return current.current !== null;
        },
        onResponderTerminationRequest: () => false,
        onResponderStart: ({ nativeEvent }: GestureResponderEvent) => {
          if (nativeEvent.touches.length > 1) cancel();
        },
        onResponderMove: move,
        onResponderRelease: (event: GestureResponderEvent) => release(event, onHold, onMove),
        onResponderTerminate: cancel,
      };
    },
  };
}

export type FrequentEntryDragState = ReturnType<typeof useFrequentEntryDrag>;
