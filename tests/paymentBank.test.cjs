const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const { device, tick } = require("./paymentDevice.cjs");
const load = modules();
const { parsePayment } = load("src/lib/payments/parsePayment.ts");
const { bankPatterns, bankSources, nativeBankPatterns } = load("src/constants/paymentBanks.ts");
const { paymentAppAliases } = load("src/constants/paymentNotifications.ts");
const received = +new Date(2026, 11, 30, 19);
const parse = (text, source = "ibk") => parsePayment("example", source, text, received);
const debit = "입출금내역 알림\n[출금] 8,500원 체크카드 동네카페 000-0000**-00-***\n12/30 10:20";
const withdrawal = debit.replace("체크카드 ", "");
const incoming = "입출금내역 알림\n[입금] 1원 테스트 000-0000**-00-***\n12/30 10:20";
const transfer = "출금 1원\n김*랑님 12/30 10:20 000000-**-***000 테스트 스마트폰출금 1 잔액10,000";
const kb =
  "출금 8,500원\n김*랑님 12/30 10:20 000000-**-***000 동네카페 체크카드출금 8,500 잔액10,000";

test("bank source names are distinct from card apps and bank rules reach the native setup", async () => {
  const d = device();
  await d.render().connect();
  const { sources, rules } = d.binding();
  for (const [app, source] of [
    ["IBK기업은행", "ibk"],
    ["i-ONE Bank", "ibk"],
    ["i-ONE Bank - 개인고객용", "ibk"],
    ["KB스타뱅킹", "kbBank"],
    ["KB국민은행", "kbBank"],
    ["KB Pay", "kb"],
    ["디지털온누리", "onnuri"],
  ]) {
    assert.equal(sources[app.toLowerCase().replace(/[\s._-]/g, "")], source);
  }
  assert.equal(paymentAppAliases["알수없는앱"], undefined);
  assert.ok(new RegExp(rules.source).test("ibk"));
  assert.ok(new RegExp(rules.source).test("kbBank"));
  assert.ok(!new RegExp(rules.source).test("kb"));
  assert.equal(rules.withdrawal, bankPatterns.withdrawal.source);
  d.unmount();
});

test("recognize a bank debit using the transaction amount instead of the balance and discard personal fields", () => {
  for (const [source, text] of [
    ["ibk", debit],
    ["kbBank", kb],
    ["ibk", debit.replace("000-0000**-00-***", "123-**-*****")],
    ["ibk", debit.replace("000-0000**-00-***", "123-45-67890")],
    ["ibk", debit.replace("[출금]", "[체크카드출금]").replace("체크카드 동네", "동네")],
    ["ibk", debit.replace("체크카드", "[체크]")],
    ["kbank", "체크카드 승인\n8,500원\n동네카페\n12/30 10:20\n잔액 100,000원"],
  ]) {
    const clean = text.replace(new RegExp(nativeBankPatterns.privateFields, "gi"), " ");
    assert.doesNotMatch(clean, /김|랑님|0000|잔액|123|67890|\*/);
    for (const raw of [clean, text]) {
      const p = parse(raw, source);
      assert.equal(p?.content, "동네카페", source);
      assert.equal(p.amount, 8500);
      assert.equal(p.time, "10:20");
      assert.equal(p.date, "2026-12-30");
      assert.ok(!p.reviewOnly);
    }
  }
});

test("all bank sources interpret the transaction fields regardless of their order and line breaks", () => {
  const layouts = [
    ["출금 알림\n동네카페 8,500원\n잔액 30,000원", true],
    ["출금 안내\n거래처: 동네카페\n거래금액: 8,500원", true],
    ["출금\n동네카페\n8,500원\n잔액 1,000원", true],
    ["동네카페에서 8,500원이 출금됐어요", true],
    ["체크카드 결제금액 8,500원 잔액 9,000원\n동네카페", false],
    ["체크카드 승인 8,500원 동네카페\n출금가능금액: 1,000원", false],
    ["동네카페\n8,500원 출금\n[체크]\n거래 후 잔액 100,000원", false],
  ];
  for (const source of Object.keys(bankSources)) {
    for (const [text, review] of layouts) {
      const item = parse(text, source);
      assert.equal(item?.content, "동네카페", source + " " + text);
      assert.equal(item.amount, 8500);
      assert.equal(Boolean(item.reviewOnly), review);
    }
    for (const [text, type] of [
      [incoming, "income"],
      [transfer, "expense"],
    ]) {
      const item = parse(text, source);
      assert.equal(item?.amount, 1, source);
      assert.equal(item.type, type);
      assert.equal(item.reviewOnly, true);
      assert.equal(item.time, "10:20");
    }
    for (const text of ["입출금 알림\n동네카페 8,500원", "출금 알림\n출금가능금액 8,500원"]) {
      assert.equal(parse(text, source), null, text);
    }
  }
});

test("credentials, ATM, conflicting directions and uncertain amounts never become expenses", () => {
  for (const text of [
    "입금 8,500원 출금 8,500원",
    "체크카드 혜택 3,000원",
    "체크카드 연회비 안내 10,000원",
    "체크카드 결제한도 3,000원",
    "인터넷뱅킹 출금 예정 8,500원",
    "모바일 출금 신청 8,500원\n동네카페",
    "이체 8,500원 체크카드 동네카페",
    "출금 8,500원 ATM 현금인출",
    "체크카드 출금 예정 8,500원 동네카페",
    "체크카드출금 8,500원 동네카페 승인취소",
    "출금 8,500원 동네카페 인증번호 123456",
    "입출금내역 알림\n잔액 9,900원",
    "출금 8,500원 동네카페 9,000원",
    "출금 0원 동네카페",
    "[체크카드] 잔액 8,500원",
  ])
    assert.equal(parse(text), null, text);
  assert.equal(parse(withdrawal, "kb"), null);
  assert.equal(parse(debit, "unsupported"), null);
  assert.ok(bankPatterns.deposit.test(incoming.replace(/\s/g, "")));
  assert.ok(bankPatterns.transfer.test(transfer.replace(/\s/g, "")));
});

test("an excluded bank notice from an older build leaves only its time and source and never opens or saves", async () => {
  const d = device();
  await d.render().connect();
  const now = Date.now();
  d.deliver("ibk", "", now, d.binding().token, "excluded");
  await tick();
  const settings = d.render();
  assert.equal(settings.lastReceived.ibk, now);
  assert.equal(settings.lastExcluded.ibk, now);
  assert.equal(settings.lastUnsupported, false);
  assert.equal(settings.recent.ibk, undefined);
  assert.equal(d.stored().pending.length + d.opened.length + d.saved.length, 0);
  d.unmount();
});

test("ambiguous withdrawals open only for review; explicit debit supports quick save and card-bank duplication checks", async () => {
  const d = device();
  await d.render().connect();
  const noDate = (text) => text.split("\n12/30")[0];
  const uncertain = d.deliver("ibk", noDate(withdrawal).replace("8,500", "6,000"));
  await d.tap(uncertain, true);
  assert.equal(d.opened[0].reviewOnly, true);
  assert.equal(d.opened[0].content, "동네카페");
  assert.equal(d.checked.length + d.saved.length, 0);
  const verified = d.deliver("ibk", noDate(debit));
  await d.tap(verified, true);
  assert.equal(d.saved[0].requestId, verified);
  assert.equal(d.saved[0].amount, "8500");
  const another = d.deliver("bc", "카드 승인 8,500원 동네카페");
  await d.tap(another, true);
  assert.equal(d.saved.length, 1);
  assert.equal(d.opened.at(-1).possibleDuplicate, true);
  d.unmount();
});
