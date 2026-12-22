import { useCallback, useState } from "react";
import {
  type CalendarHeatmapMode,
  CalendarHeatmapModes,
  canApplyCalendarHeatmap,
} from "../constants/calendarHeatmap";
import { readCalendarHeatmapMode, writeCalendarHeatmapMode } from "../lib/calendarHeatmapSettings";

export function useCalendarHeatmapSetting(isPlusActive: boolean) {
  const [savedMode, setSavedMode] = useState(readCalendarHeatmapMode);
  // Keep the preference intact while access is loading or the subscription is inactive.
  const mode = canApplyCalendarHeatmap(savedMode, isPlusActive)
    ? savedMode
    : CalendarHeatmapModes.highlight;

  const updateMode = useCallback(
    (next: CalendarHeatmapMode) => {
      if (!canApplyCalendarHeatmap(next, isPlusActive)) return;
      writeCalendarHeatmapMode(next);
      setSavedMode(next);
    },
    [isPlusActive],
  );

  return { mode, updateMode };
}
