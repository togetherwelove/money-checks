import { FixedColors } from "./fixedColors";

export const ChatGptPlugin = {
  url: "https://chatgpt.com/plugins/plugin_asdk_app_6b023e76b7a88191bb0b15257c43a0c5",
  // Public OAuth client registered for the published 알뜰 가계부 plugin.
  clientId: "2299e1e8-90e2-4c26-b26c-0448d1c30554",
  permissionsRpc: "mcp_list_connection_details",
  manageUrl: "https://money-checks-mcp.rkdcksdnr1.workers.dev/connect",
} as const;

export const ChatGptSheetDetents = [0.8, 1];
export const ChatGptOptionStyle = { backgroundColor: FixedColors.transparent } as const;

export const ChatGptCopy = {
  title: "ChatGPT 연결",
  close: "ChatGPT 연결 닫기",
  app: "알뜰",
  service: "ChatGPT",
  guide: "연결 방법",
  status: {
    free: "plus 전용",
    checking: "확인 중",
    disconnected: "연결 안 됨",
    connected: "연결됨",
    reconnect: "재연결 필요",
    error: "확인 실패",
  },
  description: {
    free: "알뜰 plus를 구독하면 ChatGPT에서 가계부를 조회하고 기록할 수 있어요.",
    checking: "알뜰 계정의 연결 상태를 확인하고 있어요.",
    disconnected: "ChatGPT에 알뜰 가계부를 연결해 보세요.",
    reconnect: "가계부 접근 권한이나 계정 승인을 다시 확인해 주세요.",
    error: "연결 상태를 확인하지 못했어요. 네트워크를 확인하고 다시 시도해 주세요.",
  },
  steps: [
    "ChatGPT에서 ‘알뜰 가계부’를 설치하고 연결을 눌러요.",
    "지금 쓰는 알뜰 plus 계정으로 로그인해요.",
    "기본 가계부와 권한을 고르고 ‘선택한 가계부 연결’을 눌러요.",
  ],
  sharedBookNotice: "공유 가계부를 연결하면 다른 구성원의 내역도 ChatGPT에 전달돼요.",
  book: "기본 가계부",
  permissions: "허용한 작업",
  read: "조회",
  write: "등록",
  manage: "내 내역 수정·삭제",
  details: "자산·구성원 권한",
  manageDetails: "자산·구성원 권한 관리",
  detailAccess: {
    all: "모두 허용",
    assets: "자산만",
    members: "구성원만",
    none: "허용 안 함",
  },
  connect: "ChatGPT에서 연결하기",
  open: "ChatGPT에서 알뜰 열기",
  openPlus: "알뜰 plus 보기",
  refresh: "연결 상태 다시 확인",
  retry: "다시 시도",
  examples: "이렇게 말해 보세요",
  exampleHint: "문장을 누르면 복사돼요. ChatGPT에서 알뜰 가계부를 선택해 붙여 넣어 보세요.",
  check: "알뜰에서 기본 가계부 조회 성공 여부만 알려 줘.",
  queries: ["이번 달 총지출을 알려 줘.", "지난달과 이번 달 지출을 비교해 줘."],
  entry: "오늘 점심 12,000원 식비로 등록해 줘.",
  copy: "예시 문장 복사",
  copied: "문장을 복사했어요.",
  copyFailed: "문장을 복사하지 못했어요.",
  help: "연결이 잘 안 되나요?",
  troubleshooting:
    "링크가 열리지 않으면 ChatGPT의 플러그인에서 ‘알뜰 가계부’를 검색해 주세요.\n\n알뜰 plus를 구독한 계정으로 연결했는지 확인해 주세요. 문제가 계속되면 ChatGPT 설정에서 알뜰 가계부 연결을 해제한 뒤 다시 연결해 보세요.",
  verify: "알뜰에서 연결을 승인했어요. 첫 번째 예시로 ChatGPT에서도 확인해 보세요.",
} as const;
