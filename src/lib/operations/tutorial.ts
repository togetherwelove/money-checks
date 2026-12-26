import { ScreenTutorials, TutorialCopy, type TutorialScreen } from "../../constants/screenTutorial";
import type { Guides } from "./guides";

export type TutorialOptions = {
  screen: TutorialScreen;
  guest?: boolean;
  clipboard?: boolean;
  canAdd?: boolean;
  canCopy?: boolean;
  allPeriods?: boolean;
};

export function tutorialSteps(
  overrides: Guides["tutorial"],
  { screen, guest, clipboard, canAdd = true, canCopy = true, allPeriods }: TutorialOptions,
) {
  return ScreenTutorials[screen].flatMap(({ target, title, body }) => {
    if (target === "copy" && !canCopy) return [];
    if (!canAdd && (target === "append" || target === "categories")) return [];
    const base = overrides.get(`${screen}.${target}`);
    if (base === null) return [];
    const variant =
      screen === "charts" && allPeriods
        ? "allPeriods"
        : target === "append" && guest
          ? "guestEntry"
          : target === "append" && clipboard
            ? "clipboardEntry"
            : undefined;
    const custom = variant && overrides.get(`${screen}.${variant}`);
    if (custom === null) return [];
    const fallback =
      variant === "allPeriods"
        ? TutorialCopy.allPeriods
        : variant
          ? { body: TutorialCopy[variant], title: undefined }
          : undefined;
    return [
      {
        target,
        title: custom?.title ?? fallback?.title ?? base?.title ?? title,
        body: custom?.body ?? fallback?.body ?? base?.body ?? body,
      },
    ];
  });
}
