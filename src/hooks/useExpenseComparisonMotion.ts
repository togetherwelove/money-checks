import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";
import { ExpenseComparisonMotion as Motion } from "../constants/monthlyInsightCharts";

export function useExpenseComparisonMotion(isActive: boolean) {
  const [progress] = useState(() => new Animated.Value(Motion.full));
  const [expanded, setExpanded] = useState(false);
  const target = useRef<number>(Motion.full);
  const reduced = useRef(false);

  useEffect(() => {
    if (!isActive) return;
    let mounted = true;
    let preferenceChanged = false;
    const update = (enabled: boolean) => {
      reduced.current = enabled;
      if (enabled) progress.setValue(target.current);
    };
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      preferenceChanged = true;
      update(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (mounted && !preferenceChanged) update(enabled);
      },
      () => {},
    );
    return () => {
      mounted = false;
      progress.setValue(target.current);
      subscription.remove();
    };
  }, [isActive, progress]);

  function toggleZoom() {
    if (!isActive) return;
    const expand = target.current === Motion.full;
    target.current = expand ? Motion.matched : Motion.full;
    setExpanded(expand);
    if (reduced.current) {
      progress.setValue(target.current);
      return;
    }
    Animated.timing(progress, {
      toValue: target.current,
      duration: Motion.durationMs,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: false,
    }).start();
  }

  return { progress, expanded, toggleZoom };
}

export type ExpenseComparisonZoom = ReturnType<typeof useExpenseComparisonMotion>;
