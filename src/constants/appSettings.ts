import { MenuDesign } from "./menuDesign";

export const AppSettingsCopy = {
  categoryModalTitle: "분류 관리",
  addExpenseCategory: "지출 분류 추가",
  addIncomeCategory: "수입 분류 추가",
  categoryBookPrefix: "적용 가계부: ",
  categoryBookUnavailable: "편집 가능한 가계부를 선택해 주세요.",
  expenseTextColorDescription: "앱 전체의 지출 텍스트 색상을 선택할 수 있어요.",
  expenseTextColorTitle: "지출 텍스트 색상",
  heatmapDescription: "매달 지출이 많았던 날을 한눈에 볼 수 있어요.",
  heatmapPreview: "미리보기",
  heatmapExampleAmount: "예시 금액",
  heatmapApply: "달력 지출 표시 적용",
  heatmapClose: "달력 지출 표시 설정 닫기",
  heatmapTitle: "달력 지출 표시",
  summaryBaseDayPickerTitle: "요약 기준일",
  summaryBaseDayPlaceholder: "일자 지정",
  summaryBaseDayTitle: "기준일",
  summaryModePickerConfirmLabel: "확인",
} as const;

export const AppSettingsUi = {
  summaryBaseDayWheelHeight: 216,
  summaryBaseDayDialogMaxWidth: 360,
  selectionChevronIconSize: MenuDesign.controlIconSize,
} as const;
