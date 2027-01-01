import {
  CATEGORY_GRID_GAP,
  CATEGORY_GRID_MIN_CELL_SIZE,
  CATEGORY_GRID_MIN_COLUMNS,
} from "../constants/categorySelector";

export type CategoryGridPosition = {
  x: number;
  y: number;
};

export type CategoryGridMetrics = {
  cellSize: number;
  columns: number;
};

export function resolveCategoryGridMetrics(
  width: number,
  minimumCellSize?: number,
): CategoryGridMetrics {
  if (width <= 0) {
    return { cellSize: CATEGORY_GRID_MIN_CELL_SIZE, columns: CATEGORY_GRID_MIN_COLUMNS };
  }

  const columnsThatFit = (size: number) =>
    Math.floor((width + CATEGORY_GRID_GAP) / (size + CATEGORY_GRID_GAP));
  const preferredColumns = Math.max(
    columnsThatFit(CATEGORY_GRID_MIN_CELL_SIZE),
    CATEGORY_GRID_MIN_COLUMNS,
  );
  const columnCount = minimumCellSize
    ? Math.max(1, Math.min(preferredColumns, columnsThatFit(minimumCellSize)))
    : preferredColumns;

  return {
    cellSize: (width - CATEGORY_GRID_GAP * (columnCount - 1)) / columnCount,
    columns: columnCount,
  };
}

export function resolveCategoryGridHeight(
  itemCount: number,
  cellSize: number,
  columns: number,
): number {
  if (itemCount <= 0 || cellSize <= 0 || columns <= 0) {
    return 0;
  }

  const rowCount = Math.ceil(itemCount / columns);
  return rowCount * cellSize + Math.max(0, rowCount - 1) * CATEGORY_GRID_GAP;
}

export function resolveCategoryGridPosition(
  index: number,
  cellSize: number,
  columns: number,
): CategoryGridPosition {
  const rowIndex = Math.floor(index / columns);
  const columnIndex = index % columns;

  return {
    x: columnIndex * (cellSize + CATEGORY_GRID_GAP),
    y: rowIndex * (cellSize + CATEGORY_GRID_GAP),
  };
}

// Keep the touched view mounted at its starting cell while its neighbours make space.
export function categoryPreviewSlot(index: number, from: number, to: number) {
  if (index > from && index <= to) return index - 1;
  if (index < from && index >= to) return index + 1;
  return index;
}

// Use the lifted tile's center, so grabbing the corner doesn't cause an early swap.
export function resolveCategoryDropIndex(
  from: number,
  delta: CategoryGridPosition,
  { cellSize, columns }: CategoryGridMetrics,
  itemCount: number,
): number {
  const stride = cellSize + CATEGORY_GRID_GAP;
  const column = (from % columns) + Math.round(delta.x / stride);
  const row = Math.floor(from / columns) + Math.round(delta.y / stride);
  if (column < 0 || column >= columns || row < 0 || row * columns >= itemCount) return from;
  // The add tile and empty slots never participate in the saved order.
  return Math.min(row * columns + column, itemCount - 1);
}
