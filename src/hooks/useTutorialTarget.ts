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
    setFrame(layout);
    root.current?.measureInWindow((x, y, width, height) => {
      if (width && height && (x !== layout.x || y !== layout.y)) {
        setFrame((current) => (current === layout ? { x, y, width, height } : current));
      }
    });
  }

  useLayoutEffect(() => {
    if (!frame || target === "tabs") return;
    let previous: TutorialRect | null = null;
    let retry: ReturnType<typeof setTimeout>;
    let stopped = false;
    const stop = () => {
      stopped = true;
      clearTimeout(retry);
      clearTimeout(timeout);
    };
    const settle = (rect: TutorialRect | null) => {
      if (stopped) return;
      stop();
      settledFrame.current = frame;
      setMeasurement({ target, frame, rect });
    };
    const measure = () => {
      retry = setTimeout(measure, Ui.measureIntervalMs);
      tutorialTargets[target].ref.current?.measureInWindow((x, y, width, height) => {
        if (stopped || !width || !height) return;
        if (target === "append" && y >= frame.y + frame.height - footerHeight) return;
        // Wait for the tab transition, sheet presentation or initial list scroll to settle.
        const stable =
          previous &&
          previous.x === x &&
          previous.y === y &&
          previous.width === width &&
          previous.height === height;
        previous = { x, y, width, height };
        if (stable || settledFrame.current === frame) settle(previous);
      });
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
