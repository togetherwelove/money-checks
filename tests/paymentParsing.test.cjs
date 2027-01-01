const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, entry } = require("./annualReportHelpers.cjs");
const load = modules();
const { bankSources } = load("src/constants/paymentBanks.ts");
const { parsePayment } = load("src/lib/payments/parsePayment.ts");
const { paymentDraft, alreadyRecorded } = load("src/lib/payments/paymentDraft.ts");
const { PaymentSources, sharedPaymentShortcut, paymentAppAliases } = load(
  "src/constants/paymentNotifications.ts",
);
const receivedAt = +new Date(2026, 11, 30, 18);
const parse = (text, source = "kb", now = receivedAt) => parsePayment("test", source, text, now);

test("one notification action handles each supported app using local synthetic notifications", () => {
  const examples = {
    ...Object.fromEntries(
      Object.keys(bankSources).map((source) => [
        source,
        "입출금내역 알림\n[출금] 8,500원 체크카드 동네카페 000-0000**-00-***\n12/30 11:10",
      ]),
    ),
    onnuri: "[디지털온누리상품권]\n테스트님, 동네카페에서 8,500원이 결제되었습니다.",
    hyundai: "현대카드0100 홍*동님 승인\n8,500원 일시불\n12/30 11:10 동네카페\n누적 53,000원",
    shinhan: "신한카드 승인\n체크카드 승인\n8,500원 일시불\n12/30 11:10 동네카페\n잔액 240,000원",
    kb: "KB국민카드6009승인 김*형님 8,500원 일시불 12/30 10:48 동네카페 누적 88,000원",
    toss: "카드 결제\n동네카페에서 8,500원을 결제했어요",
    samsung: "삼성카드 승인\n8,500원 동네카페",
    monimo: "카드 이용\n삼성카드 8,500원 승인\n동네카페",
    hana: "하나카드 국내승인\n8,500원 일시불 12/30 11:10 동네카페",
    woori: "우리WON카드\n8,500원 결제\n동네카페",
    lotte: "롯데카드(1234)승인\n가맹점:동네카페\n8,500원\n12/30 13:20",
    nh: "NH pay\n국내 승인\n12/30 11:10\n8,500원\n동네카페",
    bc: "BC카드 승인\n12/30 11:10\n8,500원\n동네카페\n자동결제",
    kakao: "카카오뱅크 체크카드\n동네카페 8,500원 승인\n잔액 333,000원",
  };
  assert.deepEqual(Object.keys(PaymentSources).sort(), Object.keys(examples).sort());
  for (const [source, text] of Object.entries(examples)) {
    const payment = parse(text, source);
    assert.equal(payment?.amount, 8500, source);
    assert.equal(payment.content, "동네카페", source);
    assert.equal(payment.source, source);
    assert.equal(payment.date, "2026-12-30");
  }
  assert.equal(paymentAppAliases.kbpay, "kb");
  assert.equal(paymentAppAliases.monimo, "monimo");
  assert.equal(paymentAppAliases["nhpay(nh페이)"], "nh");
  assert.equal(paymentAppAliases["신한sol페이"], "shinhan");
  assert.equal(paymentAppAliases["카카오톡"], undefined);
});

test("Onnuri keeps the merchant and amount when the title repeats the payment confirmation", () => {
  const { isLikelyCardSms, parseCardSms } = load("src/lib/cardSmsParser.ts");
  for (const ending of ["결제되었어요.", "결제됐어요", "결제되었습니다.", "결제 되었어요"]) {
    const body = "테스트님, 동네 책방에서 9,500원이 " + ending;
    const payment = parse("결제되었어요\n" + body, "onnuri");
    assert.ok(payment, ending);
    const draft = paymentDraft(payment, "me", [], []);
    assert.equal(draft.content, "동네 책방");
    assert.equal(draft.amount, "9500");

    const message = "[디지털온누리상품권]\n" + body;
    assert.equal(isLikelyCardSms(message), true);
    const sms = parseCardSms(message);
    assert.equal(sms.merchantName, draft.content);
    assert.equal(sms.amount, payment.amount);
  }
});

test("a payment confirmation alone cannot fill in a missing merchant", () => {
  const notice = "결제되었어요\n동네카페에서 9,000원이 결제되었어요.";
  assert.equal(parse(notice, "onnuri")?.content, "동네카페");
  assert.equal(parse("결제되었어요\n9,000원이 결제되었어요.", "onnuri"), null);
});

test("ambiguous, incomplete, foreign, denied and sensitive alerts cannot create a draft", () => {
  const purchase = "카드 승인\n12/30 11:10\n8,500원\n동네카페";
  for (const suffix of [
    "취소",
    "환불",
    "거절",
    "승인 불가",
    "승인 대기",
    "승인 요청",
    "3개월 할부",
    "해외",
    "이체",
    "입금",
    "이벤트",
    "광고",
    "인증번호 123456",
    "USD 8",
    "결제 예정",
    "포인트 사용 1,000원",
    "실결제 5,500원",
    "https://example.org",
  ]) {
    assert.equal(parse(purchase + "\n" + suffix), null, suffix);
  }
  for (const text of [
    "카드 승인\n12/30 09:02\n8,500원",
    "카드 승인 알림\n앱에서 확인해 주세요.",
    "카드 승인 동네카페 0원",
    "카드 승인 동네카페 -1,500원",
    "카드 승인 동네카페 1,23원",
    "카드 승인 동네카페 9.50원",
    "출금 30,000원 동네은행 잔액 20,000원",
    "카드 승인\n동네카페\n누적 2,000원",
  ]) {
    assert.equal(parse(text), null, text);
  }
  assert.equal(parse(purchase, "unknown"), null);
  assert.equal(parse(purchase, "__proto__"), null);
});

test("separate issuer metadata, approval identifiers and completion text from the merchant", () => {
  const paragraphs = [
    "현대카드 승인\n가맹점명 : 동네카페\n이용금액 : 5,000원\n이용일시 : 2026.12.30 08:20",
    "토스\n동네카페에서 8,500원을 사용했어요",
    "하나카드 승인\n동네카페 12,000원 결제 완료",
    "카드 승인 12월 30일 19:20 500원 동네카페",
    "KB국민카드 승인\n12,000원 일시불 12/30 09:22 동네카페\n승인번호 12345678",
    "신한카드(1234) 승인\n일시불 1,200원\n가맹점 : 동네카페\n누적 이용금액 30,000원",
  ];
  for (const value of paragraphs) assert.equal(parse(value)?.content, "동네카페", value);
  assert.equal(parse(paragraphs[3]).estimatedDate, false);
  assert.equal(parse(paragraphs[3]).amount, 500);
  assert.equal(parse("카드 승인 8,500원\n승인번호 70012345"), null);
  assert.equal(parse("카드 승인 10만 5,000원\n동네카페"), null);
  assert.equal(parse("카드 승인 10 000원\n동네카페"), null);
  assert.equal(parse("카드 승인 -₩1,000 동네카페"), null);
  assert.equal(parse("카드 이용 예정\n내일 결제 5,000원\n구독 서비스"), null);
});

test("year boundaries, exact dates and missing dates are explicit", () => {
  const purchase = "카드 승인 8,500원 동네카페\n";
  const previous = parse(purchase + "12/31 23:59", "kb", +new Date(2027, 0, 1));
  assert.equal(previous.date, "2026-12-31");
  assert.equal(previous.time, "23:59");
  assert.equal(previous.estimatedDate, false);
  assert.equal(parse(purchase + "2026.12.28 09:11").date, "2026-12-28");
  assert.equal(parse(purchase).estimatedDate, true);
  assert.equal(parse(purchase + "02/30"), null);
  assert.equal(parse(purchase + "12/31"), null);
});

test("suggest the author's visible expense category only and leave assets and other members alone", () => {
  const payment = parse("카드 승인 8,500원 동네카페");
  const food = { id: "food", type: "expense", label: "식비" };
  const mine = entry("mine", {
    authorId: "me",
    content: payment.content,
    categoryId: "food",
    assetLink: { cashAssetId: "asset" },
  });
  const other = entry("other", {
    authorId: "them",
    date: payment.date,
    amount: payment.amount,
    content: payment.content,
    categoryId: "shared",
  });
  const draft = paymentDraft(payment, "me", [other, mine], [food]);
  assert.equal(draft.amount, "8500");
  assert.equal(draft.category, "식비");
  assert.equal(draft.targetMemberId, "me");
  assert.equal(draft.assetLink, undefined);
  assert.equal(draft.requestId, payment.id);
  assert.equal(paymentDraft(payment, "me", [mine], []).categoryId, "");
  assert.equal(alreadyRecorded(payment, [mine, other], "me"), false);
  assert.equal(alreadyRecorded(payment, [{ ...other, authorId: "me" }], "me"), true);
});

test("accept only a shared Apple shortcut link, never a run URL or external domain", () => {
  const id = "a".repeat(32);
  const url = "https://www.icloud.com/shortcuts/" + id;
  assert.equal(sharedPaymentShortcut(url), url);
  for (const value of [
    null,
    "",
    "shortcuts://run-shortcut",
    url + "?value=x",
    url + "/run",
    url.replace(".com", ".com.example"),
    url.replace("https", "http"),
  ]) {
    assert.equal(sharedPaymentShortcut(value), null);
  }
});
