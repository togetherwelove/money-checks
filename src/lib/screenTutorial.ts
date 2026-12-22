import {
  ScreenTutorials,
  type TutorialScreen,
  TutorialUi as Ui,
} from "../constants/screenTutorial";
import { appStorage } from "./appStorage";
import { logAppError } from "./logAppError";
import type { PaneDivision } from "../utils/windowDivision";

// The guest calendar and the signed-in calendar share the same first visit.
const completed = new Set<TutorialScreen>();

export function isTutorialRoute(route: string): route is Exclude<TutorialScreen, "entry"> {
  return route !== "entry" && Object.hasOwn(ScreenTutorials, route);
}

export function hasSeenTutorial(screen: TutorialScreen) {
  if (completed.has(screen)) return true;
  try {
    if (appStorage.getItem(`${Ui.storagePrefix}.${screen}`) === "true") completed.add(screen);
  } catch (error) {
    logAppError("ScreenTutorial", error, { step: "read", screen });
  }
  return completed.has(screen);
}

export function finishTutorial(screen: TutorialScreen) {
  completed.add(screen);
  try {
    appStorage.setItem(`${Ui.storagePrefix}.${screen}`, "true");
  } catch (error) {
    logAppError("ScreenTutorial", error, { step: "save", screen });
  }
}

export type TutorialRect = { x: number; y: number; width: number; height: number };
type Insets = { top: number; bottom: number; left: number; right: number };

function explanationInsets(
  frame: TutorialRect,
  target: TutorialRect | null,
  insets: Insets,
  division: PaneDivision | null,
) {
  if (!division) return insets;
  const { axis, first, gap, second } = division;
  const vertical = axis === "vertical";
  const start = target ? (vertical ? target.x - frame.x : target.y - frame.y) : 0;
  const end = start + (target ? (vertical ? target.width : target.height) : 0);
  const minimum = (vertical ? Ui.minimumCardWidth : Ui.minimumCardHeight) + Ui.edge * 2;
  const availableFirst = first - (vertical ? insets.left : insets.top);
  const availableSecond = second - (vertical ? insets.right : insets.bottom);
  // Use the opposite panel when it has room, otherwise keep the larger one.
  const useFirst =
    target && Math.min(availableFirst, availableSecond) >= minimum
      ? start + end >= first * 2 + gap
      : availableFirst >= availableSecond;
  if (vertical) {
    return useFirst ? { ...insets, right: second + gap } : { ...insets, left: first + gap };
  }
  return useFirst ? { ...insets, bottom: second + gap } : { ...insets, top: first + gap };
}

// Both native views are measured in window coordinates, including inside a form sheet.
export function tutorialLayout(
  frame: TutorialRect,
  target: TutorialRect | null,
  insets: Insets,
  footerHeight: number,
  division: PaneDivision | null = null,
) {
  const bounds = explanationInsets(frame, target, insets, division);
  const top = bounds.top + Ui.edge;
  const bottom = frame.height - bounds.bottom - Ui.edge;
  const sides = { left: bounds.left + Ui.edge, right: bounds.right + Ui.edge };
  const fallback = {
    hole: null,
    area: { ...sides, top, height: bottom - top, justifyContent: "center" as const },
  };
  if (!target || target.width <= 0 || target.height <= 0) return fallback;

  const padding = Ui.highlightPadding;
  const x = Math.max(insets.left, target.x - frame.x - padding);
  const y = Math.max(insets.top, target.y - frame.y - padding);
  const right = Math.min(frame.width - insets.right, target.x - frame.x + target.width + padding);
  const end = Math.min(
    frame.height - Math.max(insets.bottom, footerHeight),
    target.y - frame.y + target.height + padding,
  );
  if (right - x <= padding || end - y <= padding) return fallback;
  if (
    division &&
    (right < sides.left || x > frame.width - sides.right || end < top || y > bottom)
  ) {
    return { ...fallback, hole: { x, y, width: right - x, height: end - y } };
  }

  const above = y - top - Ui.gap;
  const below = bottom - end - Ui.gap;
  const verticalSpace = Math.max(above, below);
  const before = x - sides.left - Ui.gap;
  const after = frame.width - sides.right - right - Ui.gap;
  // Large targets may yield space, but leave at least one full tap target visible.
  const maxHeight = verticalSpace + Math.max(0, end - y - Ui.actionHeight);
  const trim = Math.max(0, Ui.cardWidth - Math.max(before, after));
  const width = right - x - trim;
  // Only shorten a wide highlight when a collapsed sheet has no room above or below.
  if (
    verticalSpace < Ui.preferredCardHeight &&
    (trim === 0 || (maxHeight < Ui.minimumCardHeight && width >= Ui.actionHeight))
  ) {
    const placeLeft = before > after;
    const startX = placeLeft ? x + trim : x;
    const left = placeLeft ? startX - Ui.gap - Ui.cardWidth : startX + width + Ui.gap;
    return {
      hole: { x: startX, y, width, height: end - y },
      area: { ...fallback.area, left, right: frame.width - left - Ui.cardWidth },
    };
  }
  if (maxHeight < Ui.minimumCardHeight) return fallback;
  const height = Math.min(maxHeight, Math.max(verticalSpace, Ui.preferredCardHeight));
  const placeAbove = above > below;
  const startY = placeAbove ? top + height + Ui.gap : y;
  const endY = placeAbove ? end : bottom - height - Ui.gap;
  if (endY - startY <= padding) return fallback;
  return {
    hole: { x, y: startY, width: right - x, height: endY - startY },
    area: {
      ...sides,
      top: placeAbove ? top : bottom - height,
      height,
      justifyContent: placeAbove ? ("flex-end" as const) : ("flex-start" as const),
    },
  };
}
