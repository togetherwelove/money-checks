import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";
import { YearCalendarUi as Ui } from "../constants/yearCalendar";
import { getYearZoom, type YearGrid } from "../utils/yearCalendar";

type Exit = { year: number; monthIndex: number | null; scrollY: number };

export function useYearCalendarZoom(
  grid: YearGrid | null,
  initialYear: number,
  onClose: () => void,
) {
  const [progress] = useState(() => new Animated.Value(0));
  const [entered, setEntered] = useState(false);
  const [exit, setExit] = useState<Exit | null>(null);
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const ready = grid !== null;

  useEffect(() => {
    let pending = true;
    const update = (enabled: boolean) => {
      pending = false;
      setReduceMotion(enabled);
    };
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", update);
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => pending && update(enabled),
      () => pending && update(false),
    );
    return () => {
      pending = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!ready || reduceMotion === null) {
      if (exit) onClose();
      return;
    }
    const toValue = exit ? 0 : 1;
    if (reduceMotion) {
      progress.setValue(toValue);
      if (exit) onClose();
      else setEntered(true);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue,
      duration: Ui.zoomDurationMs,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (!finished) return;
      if (exit) onClose();
      else setEntered(true);
    });
    return () => animation.stop();
  }, [ready, reduceMotion, progress, exit, onClose]);

  // Transform only the calendar inside each fixed year slot. Scaling the native scroll
  // view or any ancestor lets iOS size its edge blur against the zoomed frame.
  const styleForYear = useMemo(() => {
    if (!grid || reduceMotion || (entered && !exit)) return undefined;
    const opacity = progress.interpolate({
      inputRange: [0, Ui.fadeInFraction, 1],
      outputRange: [0, 1, 1],
    });
    if (exit?.monthIndex === null) return () => ({ opacity });
    const targetYear = exit?.year ?? initialYear;
    const zoom = getYearZoom(
      grid,
      exit?.monthIndex ?? grid.monthIndex,
      exit?.scrollY ?? grid.initialOffset.y,
    );
    const interpolate = (from: number, to: number) =>
      progress.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
    const translateX = interpolate(zoom.translateX, 0);
    const scale = interpolate(zoom.scale, 1);
    return (year: number) => ({
      opacity,
      transform: [
        { translateX },
        { translateY: interpolate(zoom.translateY + (year - targetYear) * zoom.yearSpacing, 0) },
        { scale },
      ],
    });
  }, [grid, initialYear, entered, exit, progress, reduceMotion]);

  return { styleForYear, closing: exit !== null, setExit, reduceMotion };
}
