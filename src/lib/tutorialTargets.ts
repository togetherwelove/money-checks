import type { ScrollViewInstance, ViewInstance } from "react-native";

export const calendarViewportRef = { current: null as ScrollViewInstance | null };
export const clipboardSuggestionRef = { current: null as ViewInstance | null };

// Keep host refs stable without registering or measuring inactive tabs on each render.
function target() {
  return { ref: { current: null as ViewInstance | null }, collapsable: false } as const;
}

export const tutorialTargets = {
  calendar: target(),
  append: target(),
  tabs: target(),
  search: target(),
  filter: target(),
  chart: target(),
  assets: target(),
  sharing: target(),
  categories: target(),
  entryType: target(),
  entryFields: target(),
  save: target(),
  copy: target(),
  join: target(),
};

export type TutorialTarget = keyof typeof tutorialTargets;

export function menuTutorialRef(itemId: string) {
  if (itemId === "share") return tutorialTargets.sharing.ref;
  if (itemId === "manage-categories") return tutorialTargets.categories.ref;
  return undefined;
}
