import type { ViewInstance } from "react-native";

// Keep host refs stable without registering or measuring inactive tabs on each render.
function target() {
  return { ref: { current: null as ViewInstance | null }, collapsable: false } as const;
}

export const tutorialTargets = {
  calendar: target(),
  append: target(),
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

export type TutorialTarget = keyof typeof tutorialTargets | "tabs";

export function menuTutorialRef(itemId: string) {
  if (itemId === "share") return tutorialTargets.sharing.ref;
  if (itemId === "manage-categories") return tutorialTargets.categories.ref;
  return undefined;
}
