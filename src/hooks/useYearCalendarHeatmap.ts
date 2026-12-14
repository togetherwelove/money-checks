import { useEffect, useState } from "react";
import { YearCalendarUi } from "../constants/yearCalendar";
import { logAppError } from "../lib/logAppError";
import { fetchYearHeatmap } from "../lib/yearCalendarExpenses";
import type { YearHeatmap } from "../utils/calendarHeatmap";

export type YearHeatmapSource = {
  bookId: string;
  preview: YearHeatmap;
};

type HeatmapCache = {
  source: YearHeatmapSource;
  years: ReadonlyMap<number, YearHeatmap>;
};

export function useYearCalendarHeatmap(
  year: number,
  source: YearHeatmapSource | null,
  visible: boolean,
) {
  const [cache, setCache] = useState<HeatmapCache | null>(null);
  const loaded = cache && cache.source === source ? cache.years.get(year) : undefined;

  useEffect(() => {
    if (!source || !visible || loaded) return;
    const controller = new AbortController();
    const { signal } = controller;
    void fetchYearHeatmap(source.bookId, year, signal)
      .then((levels) => {
        if (signal.aborted) return;
        setCache((previous) => {
          const years = new Map(previous?.source === source ? previous.years : undefined);
          years.set(year, levels);
          if (years.size > YearCalendarUi.yearCount) {
            const oldest = years.keys().next().value;
            if (oldest !== undefined) years.delete(oldest);
          }
          return { source, years };
        });
      })
      .catch((error) => {
        if (!signal.aborted) logAppError("YearCalendar", error, { year });
      });
    return () => controller.abort();
  }, [loaded, source, visible, year]);

  return loaded ?? source?.preview;
}
