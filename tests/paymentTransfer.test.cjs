const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, entry } = require("./annualReportHelpers.cjs");
const { device, tick } = require("./paymentDevice.cjs");

const load = modules();
const { parsePayment } = load("src/lib/payments/parsePayment.ts");
const { alreadyRecorded, paymentDraft } = load("src/lib/payments/paymentDraft.ts");
const { nativeBankPatterns: rules } = load("src/constants/paymentBanks.ts");
const { INCOME_CATEGORIES } = load("src/constants/incomeCategories.ts");
const received = +new Date(2026, 11, 30, 18);
const salary =
  "입출금내역 알림\n[입금] 3,250,000원 예시회사 2026.12월 급여 000-0000**-00-***\n12/30 10:20\n잔액 7,000,000원";
const sent =
  "출금 50,000원\n김*랑님 12/30 10:20 000000-**-***000 예시받는이 용돈 스마트폰출금 50,000 잔액10,000";
const summary = (text) =>
  (
    text
      .replace(new RegExp(rules.privateFields, "gi"), " ")
      .match(new RegExp(rules.transferFields, "g")) ?? []
  ).join("\n");

test("redacted bank payloads preserve date, direction and purpose without storing a counterparty or balance", () => {
  for (const [raw, kind, type, content, amount] of [
    [salary, "deposit", "income", "급여", 3250000],
    [sent, "transfer", "expense", "용돈", 50000],
    ["월급 1,250,000원이 들어왔어요 2026년 12월 30일 10:20", "deposit", "income", "급여", 1250000],
    ["입금 1원 예시회사 12/30 10:20 출금가능금액 9,000원", "deposit", "income", "입금", 1],
    ["예시님이 용돈 50,000원을 보냈어요 12/30 10:20", "deposit", "income", "용돈", 50000],
    ["예시님이 50,000원을 송금했어요 12/30 10:20", "deposit", "income", "입금", 50000],
    ["용돈 입금 처리 50,000원 12/30 10:20", "deposit", "income", "용돈", 50000],
    ["이체 출금 50,000원 입금통장 000-000-0000 12/30 10:20", "transfer", "expense", "이체", 50000],
    ["예시님에게 용돈 50,000원을 보냈어요 12/30 10:20", "transfer", "expense", "용돈", 50000],
    [
      "이체 완료 50,000원 입금계좌 000-0000-0000 12/30 10:20 수수료 500원",
      "transfer",
      "expense",
      "이체",
      50000,
    ],
  ]) {
    const text = summary(raw);
    assert.doesNotMatch(text, /예시|김|랑님|잔액|7,000,000|000-|\*/);
    const p = parsePayment("id", "ibk", text, received, kind);
    assert.deepEqual(p, parsePayment("id", "ibk", raw, received));
    assert.equal(p.type, type);
    assert.equal(p.amount, amount);
    assert.equal(p.content, content);
    assert.equal(p.date, "2026-12-30");
    assert.equal(p.time, "10:20");
    assert.equal(p.reviewOnly, true);
  }
});

test("only completed bank movements with an unambiguous amount are eligible for review", () => {
  for (const text of [
    "1원 입금 본인확인을 위해 입금자명을 입력해 주세요",
    "입금 1원 확인코드 1111",
    "30,000원을 이체해 주세요",
    "30,000원 송금 받으세요",
    "입금 예정 50,000원",
    "입금 요청 1원",
    "입금 1원 인증번호 123456",
    "미입금 금액 50,000원",
    "입금 50,000원 송금 취소",
    "이체한도 1,000,000원",
    "송금 대기 50,000원",
    "자동이체 등록 50,000원",
    "이체 실패 50,000원",
    "입금 잔액 50,000원",
    "이체 수수료 500원",
    "입금 1,000원 2,000원",
    "용돈 송금 -50,000원",
    "이체 1.20원",
    "입금 1만 5,000원",
    "입금 0원",
  ])
    assert.equal(parsePayment("id", "ibk", text, received), null, text);
  assert.equal(parsePayment("id", "kb", salary, received), null);
  assert.equal(parsePayment("id", "unknown", sent, received), null);
});

test("salary and allowance drafts use visible categories of the right direction only", () => {
  const income = parsePayment("a", "ibk", salary, received);
  const outgoing = parsePayment("b", "kbBank", sent, received);
  const incoming = parsePayment("c", "ibk", "[입금] 50,000원 용돈", received);
  const categories = [
    ...INCOME_CATEGORIES,
    { type: "expense", id: "sent", label: "용돈" },
    { type: "income", id: "received", label: "용돈" },
  ];
  const salaryDraft = paymentDraft(income, "me", [], categories);
  assert.equal(salaryDraft.type, "income");
  assert.equal(salaryDraft.category, "급여");
  assert.equal(salaryDraft.assetLink, undefined);
  assert.equal(paymentDraft(income, "me", [], []).categoryId, "");
  assert.equal(paymentDraft(outgoing, "me", [], categories).categoryId, "sent");
  assert.equal(paymentDraft(incoming, "me", [], categories).categoryId, "received");
  for (const payment of [income, outgoing, incoming])
    assert.equal(paymentDraft(payment, "me", [], categories, true), undefined);
  const expense = entry("past", {
    type: "expense",
    date: incoming.date,
    amount: incoming.amount,
    authorId: "me",
    content: incoming.content,
    categoryId: "sent",
  });
  assert.equal(alreadyRecorded(incoming, [expense], "me"), false);
  assert.equal(alreadyRecorded(outgoing, [expense], "me"), true);
  assert.equal(paymentDraft(incoming, "me", [expense], categories).categoryId, "received");
});

test("the earlier iOS bridge forwards bank transfers without auto-saving a generic alert", async () => {
  const d = device({ supportsBankTransfers: false });
  try {
    await d.render().connect();
    const { rules, token } = d.binding();
    assert.equal(rules.transfer, undefined);
    const now = Date.now();
    for (const [raw, type] of [
      ["입출금내역 알림\n[입금] 1원 예시 000-0000**-00-***", "income"],
      ["출금 1원\n예시 스마트폰출금 1 잔액10,000", "expense"],
      ["월급 입금 3,250,000원", "income"],
      ["용돈 송금 완료 50,000원", "expense"],
    ]) {
      const compact = raw.replace(/\s/g, "");
      assert.ok(!new RegExp(rules.informational, "i").test(compact));
      assert.ok(new RegExp(rules.debit, "i").test(compact));
      const redacted = raw.replace(new RegExp(rules.privateFields, "gi"), " ");
      const id = d.deliver("ibk", redacted, now, token, "purchase");
      await d.tap(id, true);
      assert.equal(d.opened.at(-1)?.id, id);
      assert.equal(d.opened.at(-1)?.type, type);
      assert.equal(d.opened.at(-1)?.reviewOnly, true);
    }
    assert.equal(d.saved.length + d.checked.length, 0);
    assert.doesNotMatch(JSON.stringify(d.stored()), /예시|잔액|000-/);
  } finally {
    d.unmount();
  }
});

test("recent and alert taps open a review; even a forced quick selection cannot save a transfer", async () => {
  const d = device();
  try {
    await d.render().connect();
    const { token } = d.binding();
    const now = Date.now();
    d.deliver("ibk", "", now - 3000, token, "excluded");
    const deposit = d.deliver("ibk", "50,000원\n용돈", now - 2000, token, "deposit");
    const transfer = d.deliver("kbBank", "50,000원\n용돈", now - 1000, token, "transfer");
    await tick();
    assert.equal(d.opened.length + d.saved.length, 0);
    assert.equal(d.stored().pending[1].possibleDuplicate, false);
    d.render().recent.ibk();
    await tick();
    d.render();
    await tick();
    assert.equal(d.opened[0]?.id, deposit);
    assert.equal(d.opened[0]?.type, "income");
    await d.tap(transfer, true);
    assert.equal(d.opened[1]?.type, "expense");
    assert.equal(d.opened[1]?.content, "용돈");
    assert.equal(d.checked.length + d.saved.length + d.stored().pending.length, 0);
    await d.tap(transfer);
    assert.equal(d.opened.length, 2);
  } finally {
    d.unmount();
  }
});
