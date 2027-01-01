import type { CategoryIconName } from "../types/category";

export const CATEGORY_CUSTOMIZATION_STORAGE_KEY = "moneychecks.category-customization.v1";
export const CUSTOM_CATEGORY_ID_PREFIX = "custom-category";
export const CUSTOM_CATEGORY_DEFAULT_ICON: CategoryIconName = "circle";
export const CUSTOM_CATEGORY_MAX_NAME_LENGTH = 12;

export const CategoryCustomizerCopy = {
  saveAction: "저장",
  cancelAction: "취소",
  saveError: "분류를 저장하지 못했어요. 연결과 편집 권한을 확인한 뒤 다시 시도해 주세요.",
  loadingCategories: "기존 분류를 불러오는 중이에요.",
  addAccessibilityLabel: "분류 추가",
  createAction: "등록",
  createIconLabel: "아이콘",
  createModalTitle: "새 분류 추가",
  createNameLabel: "이름",
  deleteAction: "삭제",
  duplicateError: "같은 분류 이름은 사용할 수 없어요.",
  emptyError: "분류 이름을 입력해 주세요.",
  moveNextAction: "한 칸 뒤로 이동",
  movePreviousAction: "한 칸 앞으로 이동",
  namePlaceholder: "분류 이름",
  newCategoryNamePrefix: "새 분류",
} as const;

export const CategoryContextMenuCopy = {
  loanDeleteBlocked: "대출이 등록되어 있어 삭제할 수 없어요.",
  deleteConfirmMessage: (name: string) => `이 가계부에서 ‘${name}’ 분류를 삭제할까요?`,
  deleteConfirmTitle: "분류 삭제",
  editAction: "수정",
  editModalTitle: "분류 수정",
} as const;

export const CategoryOrderCopy = {
  automatic: "자동 정렬",
  pending: "자동 정렬 대기",
  automaticHint: "내가 자주 쓴 분류를 먼저 보여줘요. 끄면 가계부에 저장된 순서로 돌아가요.",
  preferenceSaveError: "설정을 저장하지 못했어요. 다시 시도해 주세요.",
  turnOffTitle: "자동 정렬을 끌까요?",
  turnOffMessage:
    "자동 정렬을 끄면 가계부에 저장된 순서로 돌아가요. 이후 직접 옮긴 순서는 다른 구성원에게도 적용돼요.",
  turnOffAction: "끄기",
  moveHint: "길게 누른 채 끌면 순서를 바꿀 수 있어요.",
  automaticMoveHint: "순서를 직접 바꾸려면 ‘자동 정렬’을 먼저 꺼 주세요.",
  accessibilityHint: "길게 눌러 수정하거나 삭제할 수 있어요.",
} as const;
