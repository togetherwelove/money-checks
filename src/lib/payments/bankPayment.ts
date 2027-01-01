import { bankPatterns, bankSources } from "../../constants/paymentBanks";
import { INCOME_CATEGORY_LABELS } from "../../constants/incomeCategories";
import { PaymentCopy } from "../../constants/paymentCopy";
import type { LedgerEntryType } from "../../types/ledger";
import type { PaymentSource } from "../../constants/paymentNotifications";

// Keep the transaction date, amount and merchant; drop headers and repeated banking metadata.
const bankFields =
  /(?:입출금|계좌거래|예금거래|거래|출금)(?:\s*(?:내역|내역조회|알림|통지|안내|상세|일시|시간|내용|금액|계좌|적요))+\s*[:：]?|(?:계좌번호|계좌|통장|예금주|적요|거래점|거래처|거래구분)\s*[:：]?|(?:IBK\s*기업|KB\s*국민|NH\s*농협|기업|국민|우리|신한|하나|농협|부산|경남|전북|광주|제주)은행|i-ONE\s*Bank|KB\s*스타뱅킹|신한\s*(?:SOL|쏠)뱅크|우리WON뱅킹|하나원큐|NH스마트뱅킹/gi;
const debitLabels =
  /(?:체크|직불)(?:\s*카드)?(?:\s*(?:결제|승인|계좌|출금|구매|사용|이용|지급))*(?:\s*(?:완료|금액|내역|알림|안내))?|카드\s*출금|출금(?:액|처리|완료|됐어요|되었습니다)?|입출금|[\[\]【】]/g;
const numericTail = /(?:^|\s)(\d[\d,]*)(?=\s*$)/gm;

// Transfers arrive from the App Intent with only date, amount and purpose left in the text.
export function bankPayment(source: PaymentSource, text: string, compact: string, kind?: string) {
  if (!Object.hasOwn(bankSources, source)) return;
  const withdrawal =
    bankPatterns.withdrawal.test(compact) || bankPatterns.withdrawalHeading.test(text);
  const debit =
    bankPatterns.debit.test(compact) || (withdrawal && bankPatterns.debitMarker.test(compact));
  const deposit = kind === "deposit" || bankPatterns.deposit.test(compact);
  const sent = kind === "transfer" || bankPatterns.transfer.test(compact);
  const transferType: LedgerEntryType | undefined = deposit
    ? "income"
    : sent
      ? "expense"
      : undefined;
  return {
    excluded:
      bankPatterns.informational.test(compact) ||
      (deposit && withdrawal) ||
      (Boolean(transferType) && (debit || bankPatterns.debitMarker.test(compact))),
    transferType,
    debit,
    withdrawal,
    text: text.replace(bankPatterns.privateFields, " "),
  };
}

export function transferContent(type: LedgerEntryType, text: string) {
  if (text.includes(PaymentCopy.allowance)) return PaymentCopy.allowance;
  if (type === "income")
    return /급여|월급/.test(text) ? INCOME_CATEGORY_LABELS.salary : PaymentCopy.deposit;
  return PaymentCopy.transfer;
}

export function cleanBankFields(text: string, amount: number) {
  return text
    .replace(bankFields, " ")
    .replace(debitLabels, " ")
    .replace(numericTail, (match, digits: string) =>
      Number(digits.replaceAll(",", "")) === amount ? " " : match,
    );
}
