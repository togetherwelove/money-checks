import {
  ScreenTutorials,
  type TutorialScreen,
  TutorialUi as Ui,
} from "../constants/screenTutorial";
import { appStorage } from "./appStorage";
import { logAppError } from "./logAppError";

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

// Both native views are measured in window coordinates, including inside a form sheet.
export function tutorialLayout(
  frame: TutorialRect,
  target: TutorialRect | null,
  insets: Insets,
  footerHeight: number,
) {
  const top = insets.top + Ui.edge;
  const bottom = frame.height - insets.bottom - Ui.edge;
  const sides = { left: insets.left + Ui.edge, right: insets.right + Ui.edge };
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

  const above = y - top - Ui.gap;
  const below = bottom - end - Ui.gap;
  const verticalSpace = Math.max(above, below);
  const before = x - sides.left - Ui.gap;
  const after = frame.width - sides.right - right - Ui.gap;
  // On a short landscape screen keep small controls fully visible beside the card.
  if (verticalSpace < Ui.preferredCardHeight && Math.max(before, after) >= Ui.cardWidth) {
    return {
      hole: { x, y, width: right - x, height: end - y },
      area: {
        ...fallback.area,
        left: before > after ? x - Ui.gap - Ui.cardWidth : right + Ui.gap,
        right:
          before > after ? frame.width - x + Ui.gap : frame.width - right - Ui.gap - Ui.cardWidth,
      },
    };
  }
  // A large calendar can yield space to the explanation. Leave at least a full tap target.
  const extraSpace = Math.max(0, end - y - Ui.actionHeight);
  const height = Math.min(
    verticalSpace + extraSpace,
    Math.max(verticalSpace, Ui.preferredCardHeight),
  );
  if (height < Ui.minimumCardHeight) return fallback;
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
