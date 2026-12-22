export const AppModalOrientations = ["portrait", "portrait-upside-down", "landscape"] as const;

export const ModalCloseButtonUi = {
  accessibilityLabel: "닫기",
  touchSize: 44,
  iconSize: 20,
  pressedOpacity: 0.6,
  disabledOpacity: 0.4,
} as const;

export const CalendarPickerCopy = {
  title: "날짜 선택",
  applyAction: "적용",
} as const;
