// Match the display name passed by Shortcuts. Keep card apps and bank apps distinct.
export const bankSources = {
  ibk: ["IBK기업은행", "i-ONE Bank", "i-ONE Bank - 개인고객용", "기업은행", "IBK i-ONE Bank"],
  kbBank: ["KB스타뱅킹", "KB국민은행", "국민은행", "KB Star Banking"],
  shinhanBank: [
    "신한 SOL뱅크",
    "신한 쏠뱅크",
    "신한은행",
    "신한 SOL",
    "신한 슈퍼SOL",
    "신한 슈퍼SOL - 신한 유니버셜 금융 앱",
  ],
  wooriBank: ["우리WON뱅킹", "우리은행", "우리원뱅킹"],
  hanaBank: ["하나원큐", "하나은행", "하나원큐 - 하나은행 스마트폰 뱅킹"],
  nhBank: [
    "NH스마트뱅킹",
    "NH농협은행",
    "농협은행",
    "NH올원뱅크",
    "NH올원뱅크(농협은행 대표 플랫폼)",
    "NH콕뱅크",
  ],
  kbank: ["케이뱅크", "Kbank"],
  kakao: ["카카오뱅크", "KakaoBank"],
  toss: ["토스", "Toss", "토스뱅크", "Toss Bank"],
  imBank: ["iM뱅크", "아이엠뱅크", "대구은행"],
  busanBank: ["BNK부산은행", "부산은행", "BNK부산은행모바일뱅킹"],
  knBank: ["BNK경남은행", "경남은행", "BNK경남은행모바일뱅킹"],
  kjBank: ["광주은행", "광주은행 와뱅크", "와뱅크"],
  jbBank: ["전북은행", "전북은행 - 쏙뱅크", "쏙뱅크"],
  jejuBank: ["제주은행", "제주모바일뱅킹", "JBANK"],
  scBank: ["SC제일은행", "SC제일은행 모바일뱅킹"],
  suhyup: ["수협은행", "수협 파트너뱅크", "수협 헤이뱅크", "헤이뱅크"],
  creditUnion: ["신협ON뱅크", "신협 온뱅크", "신협"],
  mgBank: ["MG더뱅킹", "새마을금고", "MG새마을금고"],
  postBank: ["우체국뱅킹", "우체국 스마트뱅킹", "잇다", "우체국뱅킹(잇다)"],
} as const;

// These patterns also run in the native App Intent when JavaScript is asleep.
// Run negative checks before removing identifiers, balances, or other metadata.
export const bankPatterns = {
  source: new RegExp("^(?:" + Object.keys(bankSources).join("|") + ")$"),
  deposit:
    /입금(?!계좌|통장|은행|자명|한도|처(?!리)|증)|받았(?:어요|습니다)|받은(?:돈|금액)|들어왔(?:어요|습니다)|님(?:이|께서).*(?:보냈|보내셨|보내주셨|송금했|송금하셨|이체했|이체하셨)/,
  transfer:
    /이체|송금|(?:스마트폰|모바일|인터넷|뱅킹|타행|당행|자동|대체|지로|간편|무통장|창구|cms)출금|보냈(?:어요|습니다)|보낸(?:돈|금액)|보내기완료/i,
  // The native queue only needs these fields for a transfer. Keep names and account numbers out.
  transferFields:
    /\b(?:\d{4}[./-])?\d{1,2}[./-]\d{1,2}(?![\d월])|(?:\d{4}년\s*)?\d{1,2}월\s*\d{1,2}일|\d{1,2}:\d{2}(?::\d{2})?|[₩￦]\s*\d[\d,]*|\d[\d,]*\s*원|월급|급여|용돈/g,
  invalidAmount:
    /[-−]\s*(?:[₩￦]\s*[\d,]+|[\d,]+\s*원)|\d\.\d+\s*원|\d\s*(?:천|만|억)\s*(?:\d|원)|(?:^|[^\d.:/-])\d{1,3}[ \u00a0]+\d{3}\s*원/,
  informational:
    /혜택|연회비|프로모션|발급|결제일안내|이용실적|사용실적|이용대금|할인안내|결제한도|잔액부족|출금가능한도|결제실패|사용불가|승인불가|결제불가|미입금|미처리|예약|요청|신청|대기|보류|(?:이체|송금|입금|출금)한도|확인(?:번호|코드)|본인확인|인증|거래중지|자동이체(?:등록|변경|해지)|입금(?:기한|마감)|(?:입금|이체|송금)(?:을|를)?(?:해주|하세|바랍|부탁)|받아주세|받으세|현금인출|현금출금|자동화기기|atm/i,
  debit:
    /(?:체크|직불)(?:카드)?(?:국내|일시불|계좌)?(?:출금|결제|승인|구매|사용|이용|지급)|카드(?:결제|승인|출금|이용|사용)/,
  debitMarker: /체크카드|직불카드|(?:체크|직불)[\]）)]/,
  withdrawal:
    /(?:^|[^입])출금(?:액|금액|내역)?[)\]：:]?[₩￦]?\d|[0-9]원(?:이|을)?출금(?!가능|계좌|한도)|[\[(]출금[\])]/,
  withdrawalHeading: /(?:^|[\r\n])\s*출금(?:\s*내역)?(?:\s*알림|\s*안내)?\s*(?:[\r\n]|$)/,
  privateFields:
    /(?:(?:출금\s*가능\s*|거래\s*후\s*)?(?:잔액|잔고)|(?:출금|사용)\s*가능\s*금액|(?:송금|이체)?\s*수수료)\s*[:：]?\s*[₩￦]?[-\d,]+\s*원?|(?:[0-9*＊●•]{2,6}-(?:[0-9*＊●•]{3,7}-){1,3}[0-9*＊●•]{1,7}|[0-9*＊●•]{2,8}-(?:[0-9*＊●•]{1,8}-){1,3}[0-9*＊●•]{3,9})|[가-힣A-Za-z*＊●•]{1,12}님(?=\s|[,，]|$)|[0-9]*[*＊●•]+[0-9*＊●•-]*|[0-9]{8,}(?![\d,]|\s*원)/gi,
};

export const nativeBankPatterns = Object.fromEntries(
  Object.entries(bankPatterns).map(([name, pattern]) => [name, pattern.source]),
);

// The first bank-enabled iOS build discarded anything matching "transfer" before dispatch.
// Use its generic alert for these candidates. The original rules above still decide direction
// and require review when the editor receives the redacted text.
export function paymentNoticeRules(supportsBankTransfers?: boolean) {
  if (supportsBankTransfers) return nativeBankPatterns;
  const { debit, deposit, transfer, ...common } = nativeBankPatterns;
  return { ...common, debit: [debit, deposit, transfer].join("|") };
}
