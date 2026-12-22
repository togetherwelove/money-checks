import type { AppColorScheme } from "./theme";
import {
  type CalendarHeatmapLevelCount,
  type CalendarHeatmapMode,
  CalendarHeatmapModes,
  type ExpenseMarker,
} from "./calendarHeatmap";
import { DarkColors } from "./colorPalettes";
import { FixedColors } from "./fixedColors";

type Tone = readonly [background: string, text: string, weekend: string, income: string];

const FIRST_LEVEL_WITH_SELECTION_INSET = 4;

function todayColors(backgroundColor: string, color: string) {
  return {
    todayBadge: { backgroundColor, overflow: "hidden" as const },
    todayText: { color },
  };
}

function palette(
  accent: string,
  onAccent: string,
  tones: readonly Tone[] & { length: typeof CalendarHeatmapLevelCount },
) {
  const base = todayColors(accent, onAccent);
  const levels = tones.map(([backgroundColor, color, weekend, income], index) => ({
    cell: { backgroundColor },
    text: { color },
    weekend: { color: weekend },
    income: { color: income },
    // The two strongest fills are close in luminance to the brand green in both themes.
    needsSelectionInset: index + 1 >= FIRST_LEVEL_WITH_SELECTION_INSET,
    ...(index === 0 ? base : todayColors(color, backgroundColor)),
  }));
  const toneFor = (marker?: ExpenseMarker) =>
    typeof marker === "number" ? levels[marker - 1] : undefined;
  return { ...base, levels, toneFor };
}

export const CalendarHeatmapPalette = {
  light: palette("#b84f36", FixedColors.white, [
    ["#fbefe9", "#1d2926", "#756257", "#106b44"],
    ["#f6cfc1", "#28201c", "#725043", "#085c38"],
    ["#e69d86", "#241a16", "#59352b", "#004329"],
    ["#a74b35", FixedColors.white, "#fff2ea", "#c5ffdd"],
    ["#762e20", FixedColors.white, "#ffd8c9", "#9de7be"],
  ]),
  dark: palette(DarkColors.calendarExpenseHighlight, "#28150f", [
    ["#372622", "#f4efec", "#d3b7ac", "#71ddaa"],
    ["#613a31", "#faf3f0", "#ecc8ba", "#84e6b7"],
    ["#915040", "#fff6f2", "#ffe1d5", "#aff9d1"],
    ["#c77b63", "#23140e", "#31190f", "#002b1d"],
    ["#f8ac91", "#23140e", "#592715", "#004530"],
  ]),
} as const satisfies Record<AppColorScheme, ReturnType<typeof palette>>;

export type CalendarHeatmapTone = ReturnType<typeof palette>["levels"][number];

export function getCalendarHeatmapPalette(mode: CalendarHeatmapMode, scheme: AppColorScheme) {
  return mode === CalendarHeatmapModes.background ? CalendarHeatmapPalette[scheme] : undefined;
}
