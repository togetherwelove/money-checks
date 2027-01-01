import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, type GestureResponderEvent } from "react-native";
import { CategoryDragDesign } from "../../constants/categorySelector";
import { type CategoryGridMetrics, resolveCategoryDropIndex } from "../../lib/categoryGrid";
import type { CategoryDefinition } from "../../types/category";

type Drag = {
  from: number;
  to: number;
  startX: number;
  startY: number;
  moved: boolean;
  offset: Animated.ValueXY;
};

type Options = {
  items: readonly CategoryDefinition[];
  metrics: CategoryGridMetrics;
  disabled: boolean;
  automatic: boolean;
  onDragChange?: (active: boolean) => void;
  onHold: (category: CategoryDefinition) => void;
  onMove: (from: number, to: number) => void;
};

export function useCategoryDrag({
  items,
  metrics,
  disabled,
  automatic,
  onDragChange,
  onHold,
  onMove,
}: Options) {
  const active = useRef<Drag | null>(null);
  const held = useRef(false);
  const [lifted, setLifted] = useState<Drag | null>(null);

  const cancel = useCallback(() => {
    if (!active.current) return;
    active.current = null;
    setLifted(null);
    onDragChange?.(false);
  }, [onDragChange]);

  // Abandon a gesture on rotation, external edits or a change of ledger/type.
  useEffect(() => cancel, [cancel, disabled, items, metrics.cellSize, metrics.columns, automatic]);

  function start(from: number, { nativeEvent }: GestureResponderEvent) {
    if (disabled || active.current || nativeEvent.touches.length !== 1) return;
    held.current = true;
    active.current = {
      from,
      to: from,
      startX: nativeEvent.pageX,
      startY: nativeEvent.pageY,
      moved: false,
      offset: new Animated.ValueXY(),
    };
    setLifted(active.current);
    onDragChange?.(true);
  }

  function move({ nativeEvent }: GestureResponderEvent) {
    const drag = active.current;
    if (!drag) return;
    if (nativeEvent.touches.length > 1) return cancel();
    const delta = { x: nativeEvent.pageX - drag.startX, y: nativeEvent.pageY - drag.startY };
    if (!drag.moved && Math.hypot(delta.x, delta.y) < CategoryDragDesign.moveThreshold) return;
    if (!automatic) drag.offset.setValue(delta);
    const to = resolveCategoryDropIndex(drag.from, delta, metrics, items.length);
    if (drag.moved && drag.to === to) return;
    active.current = { ...drag, moved: true, to };
    if (!automatic) setLifted(active.current);
  }

  function release(event: GestureResponderEvent) {
    if (!active.current) return;
    move(event);
    const drag = active.current;
    cancel();
    if (!drag || disabled) return;
    if (!drag.moved) onHold(items[drag.from]);
    else if (drag.from !== drag.to) onMove(drag.from, drag.to);
  }

  return {
    lifted,
    start,
    canSelect: () => !held.current,
    handlers: {
      // A normal swipe still scrolls. Only a lifted tile owns the remaining touch.
      onMoveShouldSetResponderCapture: () => active.current !== null,
      onResponderTerminationRequest: () => active.current === null,
      onResponderTerminate: cancel,
      onTouchStart({ nativeEvent }: GestureResponderEvent) {
        if (nativeEvent.touches.length > 1) return cancel();
        held.current = false;
      },
      onTouchMove: move,
      onTouchEnd: release,
      onTouchCancel: cancel,
    },
  };
}
