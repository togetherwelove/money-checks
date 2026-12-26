export const CATEGORY_GRID_GAP = 6;
export const CATEGORY_GRID_MIN_CELL_SIZE = 58;
export const CATEGORY_PICKER_MIN_CELL_SIZE = 52;
export const CATEGORY_GRID_MIN_COLUMNS = 6;
export const CATEGORY_ICON_SIZE = 16;
export const CATEGORY_ICON_LABEL_GAP = 4;
export const CATEGORY_ITEM_PADDING_HORIZONTAL = 1;
export const CATEGORY_ITEM_PADDING_VERTICAL = 2;
export const CategoryTileDesign = {
  radius: 10,
  labelMinimumScale: 0.86,
  filterMinHeight: 64,
  filterCheckSize: 10,
  filterBadgeSize: 16,
} as const;
export const CATEGORY_CREATE_MODAL_ICON_SIZE = 42;
export const CATEGORY_CREATE_MODAL_ICON_GAP = 8;
export const CATEGORY_CREATE_MODAL_MAX_HEIGHT = "82%";
export const CATEGORY_CREATE_MODAL_INPUT_FOCUS_DELAY_MS = 80;
export const CATEGORY_MANAGE_MODAL_MAX_HEIGHT = "60%";
export const CATEGORY_MANAGE_ACTION_BUTTON_HEIGHT = 48;
export const CATEGORY_MANAGE_MOVE_BUTTON_ICON_SIZE = 18;
export const CATEGORY_MANAGE_SCROLL_SETTLE_DELAY_MS = 180;
export const CATEGORY_ORDER_SAVE_DEBOUNCE_MS = 350;
export const CategoryFrequencyConfig = {
  storagePrefix: "money-checks.settings.frequent-categories",
  enabled: "1",
  previousMonthOffset: -1,
} as const;
export const CATEGORY_SHARED_REFRESH_DEBOUNCE_MS = 500;

export const CATEGORY_GRID_ACTION_ICON_SIZE = 20;
export const CategoryGridActionOffset = { manage: 0, count: 1 } as const;
