import type { TutorialTarget } from "../lib/tutorialTargets";
import { AppLayout } from "./layout";
import { AppModalOrientations } from "./modal";

type Step = {
  target: TutorialTarget;
  title: string;
  body: string;
};

export const ScreenTutorials = {
  calendar: [
    {
      target: "calendar",
      title: "기록할 날짜를 골라요",
      body: "날짜를 누르면 그날의 내역이 보여요. 달력을 좌우로 넘겨 다른 달도 확인해 보세요.",
    },
    {
      target: "append",
      title: "여기서 내역을 추가해요",
      body: "오른쪽 아래 ‘내역 추가’를 누르면 선택한 날짜에 수입이나 지출을 기록할 수 있어요.",
    },
    {
      target: "tabs",
      title: "다른 화면도 둘러보세요",
      body: "왼쪽 아래 ‘오늘’을 누르면 오늘 날짜로 돌아와요. 그 옆에서 분석과 자산을 열고, 아래로 쓸어내리면 달력으로 돌아와요.",
    },
  ],
  "all-entries": [
    {
      target: "search",
      title: "기억나는 단어로 찾아요",
      body: "검색창에 ‘점심’처럼 기록할 때 쓴 단어를 입력하면 관련 내역만 모아 볼 수 있어요.",
    },
    {
      target: "filter",
      title: "필요한 내역만 골라요",
      body: "기간, 분류, 구성원 등 원하는 조건을 고르고 ‘필터 적용’을 눌러 보세요.",
    },
  ],
  charts: [
    {
      target: "chart",
      title: "월별 흐름을 비교해요",
      body: "위쪽 화살표를 누르거나 화면을 좌우로 넘겨 다른 달을 확인하세요. 분류별 지출 비중을 누르면 해당 내역을 볼 수 있어요.",
    },
  ],
  assets: [
    {
      target: "assets",
      title: "자산과 부채를 한눈에 봐요",
      body: "맨 위 금액은 총자산에서 총부채를 뺀 순자산이에요. 아래에서 총자산과 총부채를 각각 확인할 수 있어요. 계좌나 대출을 등록하려면 왼쪽 위 ‘자산 추가’를 누르세요.",
    },
  ],
  "all-menu": [
    {
      target: "sharing",
      title: "가계부를 함께 써요",
      body: "‘가계부 공유’에서 함께 쓸 사람을 초대하거나, 받은 코드로 다른 가계부에 참여할 수 있어요.",
    },
    {
      target: "categories",
      title: "분류를 내게 맞춰요",
      body: "‘분류 관리’에서 필요한 분류를 추가하고 자주 쓰는 분류를 앞으로 옮겨 보세요.",
    },
  ],
  entry: [
    {
      target: "entryType",
      title: "지출과 수입을 구분해요",
      body: "돈을 썼다면 지출, 들어왔다면 수입을 선택하세요. 날짜는 맨 위에서 바꿀 수 있어요.",
    },
    {
      target: "entryFields",
      title: "금액과 내용을 입력해요",
      body: "예를 들어 금액에 8,000원, 내용에 ‘점심’을 적고 아래에서 분류를 골라 보세요.",
    },
    {
      target: "save",
      title: "체크 버튼으로 저장해요",
      body: "메모나 ‘추가 정보’가 필요하면 더 입력한 뒤 오른쪽 위 체크 버튼을 누르세요.",
    },
  ],
  share: [
    {
      target: "copy",
      title: "공유 코드로 초대해요",
      body: "‘공유 코드 복사하기’를 눌러 함께 쓸 사람에게 보내세요. 참여 요청이 오면 가계부 소유자가 승인해요.",
    },
    {
      target: "join",
      title: "초대받은 가계부에 참여해요",
      body: "‘가계부 참여’를 누르고 받은 코드를 입력하세요. 소유자가 요청을 승인하면 함께 기록할 수 있어요.",
    },
  ],
} as const satisfies Record<string, readonly Step[]>;

export type TutorialScreen = keyof typeof ScreenTutorials;

export const TutorialCopy = {
  allPeriods: {
    title: "지출 비중을 살펴봐요",
    body: "분류별로 얼마를 썼는지 확인해 보세요. 분류를 누르면 해당 내역만 모아 볼 수 있어요.",
  },
  skip: "건너뛰기",
  back: "이전",
  next: "다음",
  done: "확인",
  progress: (current: number, total: number) => `${total}단계 중 ${current}단계`,
  guestEntry: "오른쪽 아래 ‘내역 추가’를 누르고 로그인하면 선택한 날짜로 등록 화면이 열려요.",
  clipboardEntry:
    "직접 기록하려면 ‘내역 추가’를 누르세요. 복사한 결제 내역이 보이면 ‘확인 후 추가’를 눌러 금액과 날짜를 확인하세요.",
} as const;

export const TutorialUi = {
  storagePrefix: "money-checks.tutorial.v1",
  orientations: AppModalOrientations,
  edge: AppLayout.cardContentPadding,
  gap: AppLayout.cardGap,
  highlightPadding: AppLayout.compactGap,
  highlightRadius: AppLayout.cardRadius,
  highlightStroke: 2,
  dimOpacity: 0.62,
  cardWidth: 368,
  minimumCardWidth: 240,
  cardRadius: 22,
  cardPadding: 18,
  minimumCardHeight: 168,
  preferredCardHeight: 228,
  actionHeight: 44,
  progressSize: 6,
  progressActiveWidth: 18,
  measureIntervalMs: 80,
  measureTimeoutMs: 800,
} as const;
