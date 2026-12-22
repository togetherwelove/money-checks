import { useLayoutEffect, useRef, useState } from "react";
import type { LayoutChangeEvent, LayoutRectangle, ViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useWindowDivision } from "../contexts/AppWindow";
import { localDivision } from "../utils/windowDivision";

const emptyFrame: LayoutRectangle = { x: 0, y: 0, width: 0, height: 0 };

export function useResponsiveFrame() {
  const ref = useRef<ViewInstance>(null);
  const fold = useWindowDivision();
  const insets = useSafeAreaInsets();
  const [frame, setFrame] = useState(emptyFrame);

  function measure({ x, y, width, height }: LayoutRectangle) {
    if (width <= 0 || height <= 0) return;
    setFrame((previous) =>
      previous.x === x && previous.y === y && previous.width === width && previous.height === height
        ? previous
        : { x, y, width, height },
    );
  }

  // Folding and a change of safe edge can move a pane without resizing it.
  useLayoutEffect(() => {
    if (fold && ref.current) measure(ref.current.getBoundingClientRect());
  }, [fold, insets]);

  function onLayout({ nativeEvent: { layout } }: LayoutChangeEvent) {
    measure(fold && ref.current ? ref.current.getBoundingClientRect() : layout);
  }

  return { ref, onLayout, frame, insets, fold, division: localDivision(frame, fold) };
}
