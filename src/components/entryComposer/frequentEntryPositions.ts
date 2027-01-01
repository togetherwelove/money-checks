import { FrequentEntryDrag as Drag } from "../../constants/frequentEntries";

export type RowBounds = { y: number; height: number };

// Rows can wrap at larger text sizes. Swap when the moving edge crosses a neighbour's centre.
export function frequentEntryPosition(rows: RowBounds[], from: number, delta: number) {
  const start = rows[from];
  const bottom = start.y + start.height;
  const last = rows[rows.length - 1];
  const min = rows[0].y - start.y;
  const max = last.y + last.height - bottom;
  const offset = Math.max(min, Math.min(max, delta));
  let to = from;
  if (offset < 0) {
    while (to > 0 && start.y + offset < rows[to - 1].y + rows[to - 1].height / 2) to--;
  } else {
    while (to + 1 < rows.length && bottom + offset > rows[to + 1].y + rows[to + 1].height / 2) to++;
  }
  return { to, offset, min, max };
}

export function frequentEntryShift(index: number, from: number, to: number, stride: number) {
  if (index > from && index <= to) return -stride;
  if (index < from && index >= to) return stride;
  return 0;
}

export function frequentEntryScrollStep(y: number, top: number, height: number) {
  if (height <= 0) return 0;
  if (y < top + Drag.scrollEdge) return -Drag.scrollStep;
  if (y > top + height - Drag.scrollEdge) return Drag.scrollStep;
  return 0;
}
