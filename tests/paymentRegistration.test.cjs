const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, entry } = require("./annualReportHelpers.cjs");
const { device, tick, message } = require("./paymentDevice.cjs");

const load = modules();
const { paymentDraft } = load("src/lib/payments/paymentDraft.ts");
const { EXPENSE_CATEGORIES: categories } = load("src/constants/expenseCategories.ts");
const purchase = { id: "request", date: "2026-12-30", amount: 8500, content: "새봄약국" };
const personal = { id: "mine", label: "내 건강", source: "custom", type: "expense" };

test("infer common merchants locally, keep mixed stores editable, never guess a payment processor", () => {
  const draft = (content, quick = true) =>
    paymentDraft({ ...purchase, content }, "me", [], categories, quick);
  for (const [content, category] of [
    ["스타벅스 종로점", "외식"],
    ["동네카페", "외식"],
    ["(주)쿠팡이츠", "외식"],
    ["노브랜드버거", "외식"],
    ["새봄약국", "의료"],
    ["동네 스터디카페", "교육"],
    ["카카오 T 택시", "교통"],
    ["서울 주차장", "교통"],
    ["하나로마트 역삼점", "식비"],
    ["넷플릭스", "구독"],
    ["메가박스 신촌점", "여가"],
  ])
    assert.equal(draft(content)?.category, category, content);
  for (const [content, suggestion] of [
    ["GS25 동네점", "식비"],
    ["이마트24 한강점", "식비"],
    ["다이소", "생활"],
    ["쿠팡", "쇼핑"],
    ["토스페이먼츠", ""],
    ["이마트새봄약국", ""],
    ["가게123", ""],
    ["키즈카페", ""],
  ]) {
    assert.equal(draft(content), undefined, content);
    assert.equal(draft(content, false).category, suggestion, content);
  }
});

test("respect the owner's category, visibility and mixed history for the same merchant", () => {
  const mine = entry("a", { authorId: "me", content: "새봄 약국", categoryId: personal.id });
  const other = entry("b", {
    ...mine,
    authorId: "other",
    date: "2026-11-10",
    categoryId: "expense-food",
  });
  const available = [...categories, personal];
  const draft = paymentDraft(purchase, "me", [mine, other], available, true);
  assert.equal(draft.categoryId, personal.id);
  assert.equal(draft.requestId, purchase.id);
  assert.equal(draft.assetLink, undefined);
  assert.equal(draft.targetMemberId, "me");
  const mixed = [mine, { ...other, authorId: "me" }];
  assert.equal(paymentDraft(purchase, "me", mixed, available, true), undefined);
  assert.equal(paymentDraft(purchase, "me", mixed, available).categoryId, "expense-food");
  assert.equal(paymentDraft(purchase, "me", [mine], categories, true), undefined);
  assert.equal(
    paymentDraft(
      purchase,
      "me",
      [],
      categories.filter((c) => c.label !== "의료"),
      true,
    ),
    undefined,
  );
  assert.equal(
    paymentDraft(
      purchase,
      "me",
      [],
      categories.map((c) => ({ ...c, label: "변경" })),
      true,
    ),
    undefined,
  );
});

test("a combined category label still describes the original category, an unrelated rename does not", () => {
  const coffee = { ...purchase, content: "스타벅스" };
  const dining = categories.find((item) => item.label === "외식");
  const named = (label) => paymentDraft(coffee, "me", [], [{ ...dining, label }], true);
  assert.equal(named("외식/간식").category, "외식/간식");
  assert.equal(named("기념일"), undefined);
});

test("quick action checks the payment date and persists once using the notification request ID", async () => {
  const d = device();
  await d.render().connect();
  const id = d.deliver("kb");
  await d.tap(id, true);
  assert.equal(d.opened.length, 0);
  assert.equal(d.saved.length, 1);
  const [draft] = d.saved;
  assert.deepEqual(d.checked, [["home", draft.date, draft.date]]);
  assert.equal(draft.category, "외식");
  assert.equal(draft.requestId, id);
  assert.equal(draft.amount, "8500");
  assert.equal(d.stored().pending.length, 0);
  await d.tap(id, true);
  assert.equal(d.saved.length, 1);
  d.unmount();
});

test("uncertain, duplicated or unverified quick actions preserve the specific editable draft", async () => {
  for (const kind of ["unfamiliar", "offline", "duplicate", "two apps", "save failure"]) {
    const d = device();
    await d.render().connect();
    if (kind === "offline")
      d.render({
        verifyDay: async () => {
          throw Error("network");
        },
      });
    if (kind === "duplicate")
      d.render({
        verifyDay: async (_, date) => [
          entry("same", { authorId: "me", content: "동네 카페", date, amount: 8500 }),
        ],
      });
    if (kind === "two apps") d.deliver("toss");
    if (kind === "save failure") d.render({ saveDraft: async () => false });
    const id = d.deliver(
      "kb",
      kind === "unfamiliar" ? message.replace("동네카페", "미확인상점") : message,
    );
    await d.tap(id, true);
    assert.equal(d.saved.length, 0, kind);
    assert.equal(d.opened[0]?.id, id, kind);
    assert.equal(
      d.stored().pending.some((p) => p.id === id),
      false,
      kind,
    );
    if (kind === "duplicate" || kind === "two apps") assert.match(d.toasts.at(-1), /중복/);
    d.unmount();
  }
});

test("a delayed day check cannot save in a switched or disconnected book or after backgrounding", async () => {
  for (const mode of ["switch", "signout", "background", "disconnect", "readonly"]) {
    const d = device();
    let finish;
    await d
      .render({
        verifyDay: () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      })
      .connect();
    const id = d.deliver("kb");
    await d.tap(id, true);
    if (mode === "switch") d.render({ book: { id: "other" } });
    if (mode === "signout") d.render({ userId: "someone" });
    if (mode === "background") d.switchState("background");
    if (mode === "disconnect") d.render().disconnect();
    if (mode === "readonly") d.render({ canAdd: false });
    d.render();
    finish([]);
    await tick();
    assert.equal(d.saved.length + d.opened.length, 0, mode);
    d.unmount();
  }
});
