import { AppLayout } from "./layout";
import { AppFontSize, AppLineHeight } from "./typography";

export const DailyFirstEntryAdNotice = {
  storageKeyPrefix: "money-checks.ads.daily-first-entry-save.notice.v1",
  title: "내역 등록 광고는 하루 한 번이에요",
  message:
    "매일 첫 내역이 저장된 후 입력창을 닫을 때 광고가 나올 수 있어요. ‘저장 후 계속’으로 입력하는 동안에는 광고가 나오지 않아요. 광고를 불러오지 못하면 자동으로 건너뛰고, 광고를 닫아도 저장한 내역은 그대로예요.",
  confirmAction: "알겠어요",
} as const;

export const EntryRegistrationCopy = {
  reviewChangesTitle: "다른 기기에서 내역이 바뀌었어요",
  reviewChangesMessage:
    "최신 내역에 내가 수정한 항목을 반영해 확인할 수 있어요. 변경된 금액과 사진을 확인한 뒤 직접 저장해 주세요.",
  reviewChanges: "내 변경 확인",
  useLatest: "최신 내역만 열기",
  editConflict:
    "다른 기기에서 변경되었거나 삭제된 내역이에요. 다시 열어 최신 내용을 확인해 주세요.",
  alreadySaved: "이전 요청이 이미 저장됐어요. 내역을 확인한 뒤 수정해 주세요.",
  draftStorageError: "작성 중인 내역을 기기에 보관할 수 없어요. 저장 공간을 확인해 주세요.",
  editRecovered: "저장하지 못한 수정 내용을 불러왔어요.",
  editLoadError: "내역과 첨부 사진을 불러오지 못했어요. 다시 시도해 주세요.",
  amountClearAccessibilityLabel: "금액 지우기",
  categoryLabel: "분류",
  categoryRequired: "분류를 선택해 주세요",
  amountRequired: "금액을 입력해 주세요",
  contentRequired: "내용을 입력해 주세요",
  contentLabel: "내용",
  contentClearAccessibilityLabel: "내용 지우기",
  contentPlaceholder: "내용",
  datePickerAccessibilityLabel: "내역 날짜 선택",
  dateLabel: "날짜",
  datePickerConfirmAction: "확인",
  datePickerTitle: "날짜 선택",
  discardChangesCancelAction: "계속 작성",
  discardChangesConfirmAction: "폐기",
  discardChangesMessage: "입력한 내용은 저장되지 않아요.",
  discardChangesTitle: "작성 중인 내역을 폐기할까요?",
  installmentPickerTitle: "할부 선택",
  installmentPrepaymentAction: "남은 할부금 즉시 상환",
  installmentPrepaymentConfirmAction: "즉시 상환",
  installmentPrepaymentError: "남은 할부금을 즉시 상환하지 못했어요.",
  installmentPrepaymentSuccess: "남은 할부금을 즉시 상환했어요.",
  installmentPrepaymentUnavailable: "즉시 상환할 미래 할부 내역이 없어요.",
  noteLabel: "메모",
  notePlaceholder: "메모",
  paymentMethodAccessibilityLabel: "결제 방식 선택",
  paymentMethodLabel: "결제 방식",
  saveAndContinue: "저장 후 계속",
  saveCreateSuccess: "내역을 등록했어요.",
  saveError: "기록 저장에 실패했어요.",
  saveMigrationError: "DB 마이그레이션 적용이 필요해요.",
  saveUpdateSuccess: "내역을 수정했어요.",
  targetMemberLabel: "대상 구성원",
  targetMemberPlaceholder: "구성원 선택",
} as const;

export function buildEntryCreatedMessage(date: string, today: string): string {
  if (!date || date === today) return EntryRegistrationCopy.saveCreateSuccess;
  const [year, month, day] = date.split("-");
  const yearLabel = today.startsWith(`${year}-`) ? "" : `${year}년 `;
  return `${yearLabel}${Number(month)}월 ${Number(day)}일 ${EntryRegistrationCopy.saveCreateSuccess}`;
}

export function buildInstallmentPrepaymentConfirmMessage(
  installmentCount: number,
  formattedAmount: string,
): string {
  return `남은 할부 잔액 총 ${installmentCount}건(${formattedAmount})을 오늘 날짜로 즉시 상환 처리하시겠습니까? 예정된 미래의 할부 내역은 오늘 날짜의 지출로 합산됩니다.`;
}

export const EntryDateSelectorUi = {
  iconSize: 16,
  pressedOpacity: 0.7,
} as const;

export const EntryInstallmentSelectorUi = {
  iconSize: 16,
  pressedOpacity: 0.7,
} as const;

export const EntryTypeToggleUi = {
  containerHeight: AppLayout.minimumTouchSize,
  indicatorHeight: 2,
  labelFontSize: AppFontSize.body,
  labelLineHeight: AppLineHeight.body,
  labelMarginHorizontal: 4,
  optionMinWidth: 48,
  optionPaddingHorizontal: 10,
} as const;
