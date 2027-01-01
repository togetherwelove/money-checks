import {
  isPaymentSource,
  PaymentConfig,
  type PaymentSource,
} from "../../constants/paymentNotifications";
import { bankPatterns } from "../../constants/paymentBanks";
import type { LedgerEntryType } from "../../types/ledger";
import { ONNURI_PAYMENT_PATTERN } from "../../constants/onnuriPayment";
import { toIsoDate } from "../../utils/calendar";
import { bankPayment, cleanBankFields, transferContent } from "./bankPayment";
import { parseCardSms, resolveParsedCardSmsIsoDate } from "../cardSmsParser";

export type Payment = {
  id: string;
  source: PaymentSource;
  // Older pending payments only contained expenses.
  type?: LedgerEntryType;
  receivedAt: number;
  amount: number;
  content: string;
  date: string;
  time: string | null;
  estimatedDate: boolean;
  reviewOnly?: boolean;
};

// Never infer a purchase from an arbitrary withdrawal, a statement or a marketing alert.
const ignored =
  /취소|환불|거절|실패|정지|차단|인증|보안코드|비밀번호|otp|출금요청|출금신청|출금한도|카드발급|발급안내|충전|현금서비스|카드론|대출|예정|결제요청|결제대기|결제불가|사용불가|승인전|해지|납부|청구|카드대금|명세서|할부|해외|광고|이벤트|캐시백|포인트사용|승인요청|승인불가|미승인|승인대기|승인보류|한도초과|[¥$€]|USD|EUR|JPY|https?:/i;
const completed =
  /승인|일시불|카드사용|카드이용|체크(?:카드)?출금|카드결제|결제(?:완료|했|되었|됐)|사용했|이용했/;
const bankCard =
  /(?:현대|삼성|신한|(?:KB)?국민|우리|롯데|하나|(?:NH)?농협|비씨|카카오뱅크|KB|BC|NH|토스뱅크)\s?(?:신용|체크|법인|가족)?카드|KB\s?Pay|신한\s?SOL페이|하나Pay|우리WON카드|디지로카|NH\s?pay|페이북/gi;
const datePattern = /(?:^|[^\d])(?:(\d{4})[./-])?(\d{1,2})[./-](\d{1,2})(?!\d)/;
const koreanDate = /(?:(\d{4})년\s*)?(\d{1,2})월\s*(\d{1,2})일/g;
const metadata =
  /(?:결제|거래|사용|이용|승인)(?:일시|금액|일자|시간|구분|내역|알림|안내)\s*[:：]?|(?:승인|카드)번호\s*[:：]?\s*[\d*-]+|(?:가맹점명?|사용처|이용처)\s*[:：]?\s*/g;
const clockPattern = /(?:^|\D)([01]?\d|2[0-3]):([0-5]\d)(?::\d{2})?(?!\d)/;
const amountPattern = /(?:\d[\d,]*\s*원|[₩￦]\s*\d[\d,]*)/g;
const notAnAmount =
  /(?:누적(?:\s*이용)?|잔액|이용가능|사용가능|이용한도|한도|적립)\s*(?:액|금액)?\s*[)）]?\s*[:：]?\s*[₩￦]?\s*[\d,]+\s*원?/g;
const validWon = /^(?:\d+|\d{1,3}(?:,\d{3})+)$/;
const invalidName =
  /승인|체크카드|일시불|결제(?:금액|내역|안내|알림|완료)|누적|잔액|한도|본인|고객님|원입니다|알림|결제했|결제되|앱에서|확인해|^\d+원|번호|\d{7,}|^(?:결제|완료|안내|정상|금액|일시|신용|체크|사용|국내|이용|법인|토스|가맹점|카드|출금)$/;

function paymentDate(text: string, received: Date) {
  const match = text.match(datePattern);
  if (!match) return { date: toIsoDate(received), estimatedDate: true };
  const month = Number(match[2]);
  const day = Number(match[3]);
  const previousDecember = month === 12 && received.getMonth() === 0;
  const year = match[1] ? Number(match[1]) : received.getFullYear() - Number(previousDecember);
  const date = resolveParsedCardSmsIsoDate({ day, month }, new Date(year, 0, 1));
  if (!date || date > toIsoDate(received)) return null;
  return { date, estimatedDate: false };
}

function merchantFromAlert(text: string, source: PaymentSource) {
  const onnuri = source === "onnuri" && text.match(ONNURI_PAYMENT_PATTERN);
  if (onnuri) text = onnuri[1];
  // Strip card metadata before ranking merchant candidates with the existing SMS parser.
  const normalized = text
    .replace(metadata, " ")
    .replace(bankCard, " ")
    .replace(
      /(?:체크\s*카드\s*출금|체크\s*출금|체크\s*카드|본인|정상\s*승인|국내\s*승인|결제\s*완료|(?:이용|사용)했(?:어요|습니다)|썼어요)/g,
      " ",
    )
    .replace(
      /^(?:[\s[\]()·:：-]*(?:토스|카카오뱅크|토스뱅크|체크|승인|이용|신용|카드|국내|알림|사용))[\s\]()·:：-]*$/gm,
      "",
    )
    .replace(/(?:\S*[*＊]\S*|[가-힣a-zA-Z]+님)(?=\s|$)/g, " ")
    .replace(/(?:^|\s)\(?\d{4}\)?(?=\s|승인|$)/g, " ")
    .replace(
      /(?:\d{4}[./-])?(\d{1,2})[./-](\d{1,2})(?!\d)/g,
      (_, month, day) => month + "/" + day.padStart(2, "0"),
    )
    .replace(/(?:[₩￦]\s*)([\d,]+)/g, "$1원")
    .replace(
      /(?:국내|정상|해당|신용|체크|카드|자동|결제|일시불|사용|이용|일반|간편)*[.· ]?승인(?:완료|알림|안내|내역)?|일시불|체크카드출금|(?:카드|자동)?결제(?:\s*(?:했어요|했습니다|되었어요|되었습니다|됐어요)|완료|금액|내역|안내|알림)?|카드(?:이용|사용)|가맹점(?:명)?\s*[:：]/g,
      " ",
    )
    .replace(/에서(?=\s*[\d,]+\s*원)/g, " ")
    .replace(/(\d원)(?:을|이)?(?=\s|$)/g, "$1")
    .replace(/[|·：]/g, "\n")
    .replace(/^(?:\s*(?:토스|카드|국내|체크|이용|사용|신용|자동|체크출금)\s*)$/gm, "");
  const content = parseCardSms(normalized).merchantName?.replace(/^[\s:,-]+|[\s:,-]+$/g, "");
  return content && content.length <= PaymentConfig.maxMerchantLength && !invalidName.test(content)
    ? content
    : null;
}

export function parsePayment(
  id: string,
  source: unknown,
  text: string,
  receivedAt: number,
  kind?: string,
): Payment | null {
  if (!isPaymentSource(source) || !Number.isFinite(receivedAt)) return null;
  const compact = text.replace(/\s/g, "");
  const bank = bankPayment(source, text, compact, kind);
  if (bank) text = bank.text;
  if (
    ignored.test(compact) ||
    bank?.excluded ||
    (!bank && /계좌출금|이체|송금|입금/.test(compact)) ||
    (!bank?.transferType &&
      !bank?.debit &&
      !bank?.withdrawal &&
      !completed.test(compact) &&
      !/\d\s*원\s*(?:카드)?결제(?:\s|$|[.·])/.test(text))
  )
    return null;
  if (bankPatterns.invalidAmount.test(text)) return null;
  const filtered = text
    .replace(notAnAmount, "")
    .replace(koreanDate, (_, year, month, day) => (year ? year + "/" : "") + month + "/" + day);
  const amounts = new Set<number>();
  for (const match of filtered.match(amountPattern) ?? []) {
    const digits = match.replace(/[₩￦원\s]/g, "");
    if (!validWon.test(digits)) return null;
    const amount = Number(digits.replaceAll(",", ""));
    if (!Number.isSafeInteger(amount) || amount <= 0) return null;
    amounts.add(amount);
  }
  if (amounts.size !== 1) return null;
  const [amount] = amounts;
  const date = paymentDate(filtered, new Date(receivedAt));
  const content = bank?.transferType
    ? transferContent(bank.transferType, filtered)
    : merchantFromAlert(bank ? cleanBankFields(filtered, amount) : filtered, source);
  if (!date || (!content && !bank?.withdrawal && !bank?.debit)) return null;
  const time = filtered.match(clockPattern);
  return {
    id,
    source,
    type: bank?.transferType ?? "expense",
    receivedAt,
    amount,
    content: content ?? "",
    ...(!content || bank?.transferType || kind === "withdrawal" || (bank?.withdrawal && !bank.debit)
      ? { reviewOnly: true }
      : {}),
    ...date,
    time: time ? time[1].padStart(2, "0") + ":" + time[2] : null,
  };
}
