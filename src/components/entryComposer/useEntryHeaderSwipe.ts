import { useLayoutEffect, useMemo, useRef } from "react";
import {
  Animated,
  PanResponder,
  type PanResponderGestureState,
  useAnimatedValue,
} from "react-native";
import { EntrySheetGesture as Gesture } from "../../constants/entryComposer";

function isPull({ dx, dy }: PanResponderGestureState) {
  return dy > Gesture.activationDistance && dy > Math.abs(dx);
}

export function useEntryHeaderSwipe(onClose?: () => void) {
  const translateY = useAnimatedValue(0);
  const close = useRef(onClose);
  const active = useRef(false);

  useLayoutEffect(() => {
    close.current = onClose;
    if (!onClose) {
      active.current = false;
      translateY.setValue(0);
    }
  }, [onClose, translateY]);

  useLayoutEffect(() => () => translateY.stopAnimation(), [translateY]);

  const handlers = useMemo(() => {
    let pulled = false;
    function restore() {
      active.current = false;
      if (!pulled) return;
      pulled = false;
      Animated.spring(translateY, {
        toValue: 0,
        overshootClamping: true,
        useNativeDriver: true,
      }).start();
    }

    return PanResponder.create({
      // Claim empty header space before the modal root, leaving taps to child controls.
      onStartShouldSetPanResponder: (_, state) =>
        !!close.current && state.numberActiveTouches === 1,
      onMoveShouldSetPanResponderCapture: (_, state) =>
        !!close.current && state.numberActiveTouches === 1 && isPull(state),
      onPanResponderGrant: () => {
        active.current = !!close.current;
        pulled = false;
      },
      onPanResponderStart: (_, { numberActiveTouches }) => {
        if (numberActiveTouches > 1) restore();
      },
      onPanResponderMove: (_, state) => {
        if (!active.current || (!pulled && !isPull(state))) return;
        pulled = true;
        translateY.setValue(Math.max(0, state.dy));
      },
      onPanResponderTerminate: restore,
      onPanResponderRelease: (_, state) => {
        if (!active.current) return;
        const { dy, vy } = state;
        restore();
        if (
          isPull(state) &&
          (dy >= Gesture.closeDistance ||
            (dy >= Gesture.flickDistance && vy >= Gesture.flickVelocity))
        ) {
          close.current?.();
        }
      },
    }).panHandlers;
  }, [translateY]);

  return { handlers, translateY };
}
