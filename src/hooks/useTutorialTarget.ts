import { useLayoutEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, type ViewInstance, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TutorialUi as Ui } from "../constants/screenTutorial";
import { tutorialLayout, type TutorialRect } from "../lib/screenTutorial";
import {
  calendarViewportRef,
  clipboardSuggestionRef,
  type TutorialTarget,
  tutorialTargets,
} from "../lib/tutorialTargets";
import { useWindowDivision } from "../contexts/AppWindow";
import { localDivision, type PaneDivision } from "../utils/windowDivision";

type Measurement = { target: TutorialTarget; frame: TutorialRect; rect: TutorialRect | null };

export function useTutorialTarget(target: TutorialTarget, footerHeight: number) {
  const root = useRef<ViewInstance>(null);
  const insets = useSafeAreaInsets();
  const fold = useWindowDivision();
  const { fontScale } = useWindowDimensions();
  const [frame, setFrame] = useState<TutorialRect | null>(null);
  const [division, setDivision] = useState<PaneDivision | null>(null);
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const settledFrame = useRef<TutorialRect | null>(null);
  const inFooter = target === "append" || target === "tabs";

  function onLayout({ nativeEvent: { layout } }: LayoutChangeEvent) {
    setFrame({ x: 0, y: 0, width: layout.width, height: layout.height });
  }

  useLayoutEffect(() => {
    const bounds = fold && frame ? root.current?.getBoundingClientRect() : null;
    setDivision(bounds ? localDivision(bounds, fold) : null);
    if (settledFrame.current === frame) settledFrame.current = null;
  }, [frame, fold, insets.top, insets.bottom, insets.left, insets.right]);

  useLayoutEffect(() => {
    if (!frame) return;
    let previous: TutorialRect | null = null;
    let retry: ReturnType<typeof setTimeout>;
    const stop = () => {
      clearTimeout(retry);
      clearTimeout(timeout);
    };
    const settle = (rect: TutorialRect | null) => {
      stop();
      settledFrame.current = frame;
      setMeasurement({ target, frame, rect });
    };
    const measure = () => {
      retry = setTimeout(measure, Ui.measureIntervalMs);
      // A sheet can move without another layout event. Read both views in the same frame.
      const overlay = root.current?.getBoundingClientRect();
      const control = tutorialTargets[target].ref.current?.getBoundingClientRect();
      if (
        !overlay?.width ||
        !overlay.height ||
        !control?.width ||
        !control.height ||
        (inFooter && control.y - overlay.y >= frame.height - insets.bottom)
      ) {
        previous = null;
        return;
      }
      const offer =
        target === "append" ? clipboardSuggestionRef.current?.getBoundingClientRect() : null;
      const left = offer ? Math.min(control.x, offer.x) : control.x;
      const right = offer
        ? Math.max(control.x + control.width, offer.x + offer.width)
        : control.x + control.width;
      const x = left - overlay.x;
      const viewport =
        target === "calendar" ? calendarViewportRef.current?.getBoundingClientRect() : null;
      const top = viewport ? Math.max(control.y, viewport.y) : control.y;
      const end = viewport
        ? Math.min(control.y + control.height, viewport.y + viewport.height)
        : control.y + control.height;
      const start = offer ? Math.min(top, offer.y) : top;
      const y = start - overlay.y;
      const width = right - left;
      const height = end - start;
      const stable =
        previous &&
        previous.x === x &&
        previous.y === y &&
        previous.width === width &&
        previous.height === height;
      previous = { x, y, width, height };
      if (stable || settledFrame.current === frame) {
        settle(previous);
      } else if (settledFrame.current) {
        // Keep a visible guide in place while a resized sheet settles.
        setMeasurement({ target, frame, rect: previous });
      }
    };
    const timeout = setTimeout(() => settle(previous), Ui.measureTimeoutMs);
    measure();
    return stop;
  }, [
    frame,
    target,
    inFooter,
    fontScale,
    footerHeight,
    fold,
    insets.top,
    insets.bottom,
    insets.left,
    insets.right,
  ]);

  let layout = null;
  if (frame && measurement?.target === target && measurement.frame === frame) {
    layout = tutorialLayout(frame, measurement.rect, insets, inFooter ? 0 : footerHeight, division);
  }
  return { root, onLayout, frame, layout };
}
