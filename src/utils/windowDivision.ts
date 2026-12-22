import type { LayoutRectangle } from "react-native";
import { ResponsiveLayout } from "../constants/responsiveLayout";

export type PaneDivision = {
  axis: "vertical" | "horizontal";
  first: number;
  gap: number;
  second: number;
};

// UIKit reports the division in window coordinates, including its clearance.
export function localDivision(
  frame: LayoutRectangle,
  fold: LayoutRectangle | null,
): PaneDivision | null {
  if (!fold || frame.width <= 0 || frame.height <= 0) return null;
  const vertical = fold.height > fold.width;
  const size = vertical ? frame.width : frame.height;
  const start = vertical ? fold.x - frame.x : fold.y - frame.y;
  const end = start + (vertical ? fold.width : fold.height);
  const crossesFrame = vertical
    ? fold.y < frame.y + frame.height && fold.y + fold.height > frame.y
    : fold.x < frame.x + frame.width && fold.x + fold.width > frame.x;
  if (!crossesFrame || end <= 0 || start >= size || (start <= 0 && end >= size)) return null;
  const first = Math.max(0, start);
  const second = Math.max(0, size - end);
  return { axis: vertical ? "vertical" : "horizontal", first, gap: size - first - second, second };
}

export function singlePanePadding(division: PaneDivision | null) {
  if (!division) return undefined;
  const { axis, first, gap, second } = division;
  if (axis === "vertical") {
    return first >= second ? { paddingRight: second + gap } : { paddingLeft: first + gap };
  }
  // Prefer the upper display when the device is resting on a surface.
  return first >= Math.min(ResponsiveLayout.minimumPaneHeight, second)
    ? { paddingBottom: second + gap }
    : { paddingTop: first + gap };
}
