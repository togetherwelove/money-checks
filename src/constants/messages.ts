export const LedgerMembersCopy = {
  loading: "구성원을 불러오는 중이에요.",
  error: "구성원을 불러오지 못했어요.",
  retry: "구성원 다시 불러오기",
  selectAgain: "선택한 구성원이 더 이상 이 가계부에 없어요. 대상을 다시 골라 주세요.",
} as const;

export const AppMessages = {
  ledgerLoading: "내역을 불러오는 중이에요.",
  allEntriesTitle: "전체 내역",
  brand: "알뜰",
  chartScreenTitle: "분석",
  summaryIncome: "총수입",
  summaryExpense: "총지출",
  calendarTab: "홈",
  entryScreenTitle: "입출금 등록",
  ledgerEmpty: "내역 없음",
  editorAmount: "금액",
  editorUpdate: "수정",
  editorDeleteConfirmAction: "삭제",
  editorDeleteConfirmMessage: "이 기록을 삭제할까요?",
  editorDeleteConfirmTitle: "기록 삭제",
  editorDeleteCancelAction: "취소",
  editorDeleteError: "기록을 삭제하지 못했어요.",
  editorInstallmentDeleteAllAction: "전체 할부 내역 삭제",
  editorInstallmentDeleteConfirmMessage:
    "해당 건은 할부로 등록된 거래입니다. 나머지 할부 내역도 함께 삭제하시겠습니까?",
  editorInstallmentDeleteConfirmTitle: "할부 내역 삭제",
  editorInstallmentDeleteSingleAction: "이 회차만 삭제",
  editorPrepaidInstallmentDeleteAction: "일괄 삭제",
  editorPrepaidInstallmentDeleteConfirmMessage:
    "이미 선결제로 정산이 완료된 할부 내역입니다. 연관된 과거 내역과 선결제 합산 내역을 모두 삭제하시겠습니까?",
  editorNewEntry: "등록",
  entryFormerMemberSuffix: "(탈퇴)",
  authLoading: "세션을 확인하는 중이에요.",
  authSessionError: "로그인을 확인하지 못했어요. 다시 시도해 주세요.",
  authSignOut: "로그아웃",
  authSignOutConfirmMessage: "정말 로그아웃할까요?",
  authSignOutCancel: "취소",
  authSignOutConfirmTitle: "로그아웃",
  ledgerError: "데이터를 불러오지 못했어요. 다시 시도해 주세요.",
  shareTitle: "가계부 공유",
  accountSessionTitle: "로그인 정보",
  accountNicknameTitle: "별명",
  accountNicknamePlaceholder: "별명 입력",
  accountNicknameSave: "저장",
  accountNicknameRequiredError: "이름은 비워둘 수 없어요.",
  accountNicknameSuccess: "별명을 저장했어요.",
  accountNicknameError: "별명을 저장하지 못했어요.",
  accountActionTitle: "계정 작업",
  accountTitle: "계정",
  accountEmail: "이메일",
  accountEmailApplePrivateRelayLabel: "Apple 비공개 이메일",
  accountProvider: "로그인 방식",
  accountBookFallback: "생성된 가계부가 없어요.",
  accountBookSharedState: "공유 중",
  accountMembersTitle: "참여 멤버",
  accountMemberSelfSuffix: "(본인)",
  accountRoleOwner: "소유자",
  accountRoleEditor: "편집자",
  accountRoleViewer: "조회자",
  accountShareCodeHint:
    "함께 가계부를 사용하려면 코드를 복사해 다른 사람에게 보내 주세요. 복사 전 영상 광고가 표시될 수 있어요.",
  accountPlanReadOnly:
    "현재 플랜 한도를 초과해 조회만 가능해요. 가계부를 줄이거나 알뜰 Plus를 다시 구독해 주세요.",
  accountJoinCodeRequired: "공유 코드를 입력해 주세요.",
  accountJoinTitle: "가계부 참여",
  accountJoinSubtitle: "소유자가 요청을 허락하면 함께 가계부를 관리할 수 있어요.",
  accountJoinPlaceholder: "공유 코드 입력",
  accountJoinAction: "요청 보내기",
  accountJoinSuccess: "공유 가계부로 전환했어요.",
  accountJoinRequestSuccess: "소유자에게 참여 요청을 보냈어요.",
  accountJoinError: "공유 코드로 가계부에 참여하지 못했어요.",
  accountJoinRequestsTitle: "참여 요청",
  accountJoinApproveAction: "승인",
  accountJoinApproveSuccess: "참여 요청을 승인했어요.",
  accountJoinApproveError: "참여 요청을 승인하지 못했어요.",
  accountJoinRejectAction: "거절",
  accountJoinRejectSuccess: "참여 요청을 거절했어요.",
  accountJoinRejectError: "참여 요청을 거절하지 못했어요.",
  accountDisconnectHint: "연결을 끊으면 내 개인 가계부로 돌아갑니다.",
  accountDisconnectAction: "연결 끊기",
  accountDisconnectConfirmMessage:
    "공유 가계부에 더 이상 접근할 수 없어요. 다시 참여하려면 소유자의 승인이 필요해요.",
  accountDisconnectConfirmTitle: "공유 가계부에서 나갈까요?",
  accountDisconnectSuccess: "개인 가계부로 돌아왔어요.",
  accountDisconnectError: "공유 가계부 연결을 끊지 못했어요.",
  accountKickAction: "내보내기",
  accountKickAccessibilityLabelSuffix: "님 내보내기",
  accountKickConfirmMessageSuffix: "님은 이 공유 가계부에 더 이상 접근할 수 없어요.",
  accountKickConfirmTitle: "멤버를 내보낼까요?",
  accountKickSuccess: "멤버를 공유 가계부에서 내보냈어요.",
  accountKickError: "멤버를 내보내지 못했어요.",
  accountTransferOwnershipAction: "소유권 양도",
  accountTransferOwnershipAccessibilityLabelSuffix: "님에게 소유권 양도",
  accountTransferOwnershipConfirmMessageSuffix:
    "님이 이 공유 가계부의 소유자가 됩니다. 나는 편집자로 남게 돼요.",
  accountTransferOwnershipConfirmTitle: "소유권을 양도할까요?",
  accountTransferOwnershipSuccess: "소유권을 양도했어요.",
  accountTransferOwnershipError: "소유권을 양도하지 못했어요.",
  weekdayLabels: ["일", "월", "화", "수", "목", "금", "토"],
} as const;

export function buildAccountKickConfirmMessage(displayName: string): string {
  return `${displayName}${AppMessages.accountKickConfirmMessageSuffix}`;
}

export function buildAccountKickAccessibilityLabel(displayName: string): string {
  return `${displayName}${AppMessages.accountKickAccessibilityLabelSuffix}`;
}

export function buildAccountTransferOwnershipConfirmMessage(displayName: string): string {
  return `${displayName}${AppMessages.accountTransferOwnershipConfirmMessageSuffix}`;
}

export function buildAccountTransferOwnershipAccessibilityLabel(displayName: string): string {
  return `${displayName}${AppMessages.accountTransferOwnershipAccessibilityLabelSuffix}`;
}
