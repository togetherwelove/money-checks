import {
  type CalendarHeatmapMode,
  CalendarHeatmapModes,
  CalendarHeatmapOptions,
  CalendarHeatmapStorage as Storage,
} from "../constants/calendarHeatmap";
import { appStorage } from "./appStorage";

export function readCalendarHeatmapMode(): CalendarHeatmapMode {
  const saved = appStorage.getItem(Storage.key);
  if (Storage.retiredModes.some((mode) => mode === saved)) return CalendarHeatmapModes.highlight;
  const mode = CalendarHeatmapOptions.find((option) => option === saved);
  if (mode) return mode;

  // The original switch defaulted to enabled. Reading a preference must not overwrite it.
  return appStorage.getItem(Storage.legacyEnabledKey) === Storage.legacyDisabled
    ? CalendarHeatmapModes.off
    : CalendarHeatmapModes.highlight;
}

export function writeCalendarHeatmapMode(mode: CalendarHeatmapMode): void {
  appStorage.setItem(Storage.key, mode);
}
