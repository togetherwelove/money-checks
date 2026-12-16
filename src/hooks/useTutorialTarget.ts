import { useLayoutEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, type ViewInstance, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FooterTabBarUi } from "../constants/menu";
import { TutorialUi as Ui } from "../constants/screenTutorial";
import { tutorialLayout, type TutorialRect } from "../lib/screenTutorial";
import { type TutorialTarget, tutorialTargets } from "../lib/tutorialTargets";

type Measurement = { target: TutorialTarget; frame: TutorialRect; rect: TutorialRect | null };

export function useTutorialTarget(target: TutorialTarget, footerHeight: number) {
  const root = useRef<ViewInstance>(null);
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const [frame, setFrame] = useState<TutorialRect | null>(null);
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const settledFrame = useRef<TutorialRect | null>(null);

  function onLayout({ nativeEvent: { layout } }: LayoutChangeEvent) {
    setFrame({ x: 0, y: 0, width: layout.width, height: layout.height });
  }

  useLayoutEffect(() => {
    if (!frame || target === "tabs") return;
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
      if (!overlay?.width || !overlay.height || !control?.width || !control.height) {
        previous = null;
        return;
      }
      const x = control.x - overlay.x;
      const y = control.y - overlay.y;
      if (target === "append" && y >= frame.height - footerHeight) {
        previous = null;
        return;
      }
      const { width, height } = control;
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
  }, [frame, target, fontScale, footerHeight]);

  let layout = null;
  if (frame && target === "tabs") {
    const height =
      footerHeight || FooterTabBarUi.buttonSize + Math.max(insets.bottom, FooterTabBarUi.bottomGap);
    const inset = FooterTabBarUi.horizontalInset;
    layout = tutorialLayout(
      frame,
      {
        x: frame.x + inset,
        y: frame.y + frame.height - height,
        width: frame.width - inset * 2,
        height,
      },
      insets,
      0,
    );
  } else if (frame && measurement?.target === target && measurement.frame === frame) {
    layout = tutorialLayout(frame, measurement.rect, insets, footerHeight);
  }
  return { root, onLayout, frame, layout };
}
