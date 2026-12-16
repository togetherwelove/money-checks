import { MenuDesign } from "./menuDesign";

export const AppSettingsCopy = {
  categoryModalTitle: "분류 관리",
  addExpenseCategory: "지출 분류 추가",
  addIncomeCategory: "수입 분류 추가",
  categoryBookPrefix: "적용 가계부: ",
  categoryBookUnavailable: "편집 가능한 가계부를 선택해 주세요.",
  expenseTextColorDescription: "앱 전체의 지출 텍스트 색상을 선택할 수 있어요.",
  expenseTextColorTitle: "지출 텍스트 색상",
  heatmapDescription: "달력에 지출이 많은 날을 진하게 표시해요.",
  heatmapSubscriptionAction: "달력 히트맵, Plus 구독 안내 보기",
  heatmapTitle: "달력 히트맵",
  plusBadge: "plus",
  summaryBaseDayPickerTitle: "요약 기준일",
  summaryBaseDayPlaceholder: "일자 지정",
  summaryBaseDayTitle: "기준일",
  summaryModePickerConfirmLabel: "확인",
} as const;

export const AppSettingsUi = {
  summaryBaseDayWheelHeight: 216,
  summaryBaseDayDialogMaxWidth: 360,
  plusLockIconSize: 12,
  selectionChevronIconSize: MenuDesign.controlIconSize,
} as const;
