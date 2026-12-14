import { YearCalendarRange as Range, YearCalendarUi as Ui } from "../constants/yearCalendar";
import type { YearGrid } from "./yearCalendar";

// Fraction of a year between its heading and the top of the viewport.
// Negative when the previous year's last months are still visible.
export type YearPosition = { year: number; fraction: number };

export function firstYearAround(year: number) {
  return Math.max(Range.first, Math.min(year - Ui.yearsOnEachSide, Range.last - Ui.yearCount + 1));
}

export function windowStartAfterScroll(first: number, visibleYear: number) {
  const index = visibleYear - first;
  return index <= Ui.adjacentYears || index >= Ui.yearCount - 1 - Ui.adjacentYears
    ? firstYearAround(visibleYear)
    : first;
}

export function yearOffset(grid: YearGrid, first: number, position: YearPosition) {
  const offset = (position.year - first + position.fraction) * grid.contentHeight;
  const end = Ui.yearCount * grid.contentHeight - grid.viewport.height;
  return Math.max(0, Math.min(offset, end));
}

export function monthPosition(grid: YearGrid, month: Date): YearPosition {
  return {
    year: month.getFullYear(),
    fraction: grid.monthOffset(month.getMonth()) / grid.contentHeight,
  };
}

export function updateYearPosition(
  position: YearPosition,
  grid: YearGrid,
  first: number,
  offset: number,
) {
  const height = grid.contentHeight;
  const y = Math.max(0, Math.min(offset, Ui.yearCount * height - grid.viewport.height));
  // The viewport is no taller than one year. Its midpoint identifies the largest visible section.
  const midpoint = (y + grid.viewport.height / 2) / height;
  const year = first + Math.floor(midpoint);
  if (!Number.isInteger(midpoint) || position.year !== year - 1) position.year = year;
  position.fraction = (y - (position.year - first) * height) / height;
}

export function createYearWindow(grid: YearGrid, position: YearPosition) {
  const first = firstYearAround(position.year);
  const y = yearOffset(grid, first, position);
  updateYearPosition(position, grid, first, y);
  return {
    grid,
    first,
    visibleYear: position.year,
    contentOffset: { x: 0, y },
  };
}
