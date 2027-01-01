const assert = require("node:assert/strict");
const { test } = require("node:test");
const { device, shortcut, message, tick, action } = require("./paymentDevice.cjs");

test("older devices, old binaries, Android and releases without the shared link stay hidden", async () => {
  for (const setup of [
    { version: "26.5" },
    { version: "unknown" },
    { installed: false },
    { os: "android" },
    { url: "" },
    { url: "https://example.com" },
  ]) {
    const d = device(setup);
    assert.equal(d.render().visible, false);
    d.unmount();
  }
  const author = device({ url: "", authoring: true });
  assert.equal(author.render().authoring, true);
  await author.render().connect();
  assert.deepEqual(author.urls, ["shortcuts://"]);
  author.unmount();
});

test("receipt alone never opens or saves; tapping one of several notifications picks exactly that ID", async () => {
  const d = device();
  await d.render().connect();
  assert.deepEqual(d.urls, [shortcut]);
  assert.equal(d.binding().sources.kbpay, "kb");
  assert.equal(d.binding().sources["현대카드"], "hyundai");
  assert.equal(Object.keys(d.render().lastReceived).length, 0);
  const first = d.deliver("kb");
  const second = d.deliver("hyundai");
  await tick();
  const settings = d.render();
  assert.equal(d.stored().pending.length, 2);
  assert.equal(d.stored().pending[1].possibleDuplicate, true);
  assert.deepEqual(Object.keys(settings.lastReceived), ["kb", "hyundai"]);
  assert.equal("pending" in settings, false);
  assert.equal(d.events.size + d.notices.size, 0);
  assert.ok(!JSON.stringify([...d.fields.values()]).includes("잔액"));
  assert.equal(d.opened.length + d.saved.length, 0);
  await d.tap(second);
  assert.deepEqual(
    d.opened.map((x) => x.id),
    [second],
  );
  assert.deepEqual(d.dismissed, [second]);
  assert.match(d.toasts.at(-1), /중복/);
  await d.tap(second);
  assert.equal(d.opened.length, 1);
  assert.equal(d.stored().pending[0].id, first);
  d.render().recent.kb();
  await tick();
  d.render();
  await tick();
  assert.deepEqual(
    d.opened.map((x) => x.id),
    [second, first],
  );
  assert.equal(d.render().canReopen, false);
  assert.equal(d.saved.length, 0);
  d.unmount();
  assert.equal(d.listeners.size + d.states.size, 0);
});

test("inactive taps wait for unlock and app readiness, never overwrite a busy form", async () => {
  const d = device();
  await d.render().connect();
  d.switchState("background");
  const id = d.deliver("toss");
  await d.tap(id);
  assert.equal(d.opened.length, 0);
  d.switchState("active");
  await tick();
  d.render({ ready: false });
  assert.equal(d.opened.length, 0);
  d.render({ ready: true, openDraft: () => false });
  await tick();
  assert.match(d.toasts.at(-1), /작성 중/);
  assert.equal(d.stored().pending.length, 1);
  d.render({
    openDraft: (item) => {
      d.opened.push(item);
      return true;
    },
  });
  await d.tap(id);
  assert.equal(d.opened.length, 1);
  assert.equal(d.stored().pending.length, 0);
  d.unmount();
});

test("retry storage failure before acknowledging, tolerate replay after failed acknowledgement", async () => {
  const d = device();
  await d.render().connect();
  d.toggleWrite(true);
  d.deliver("kb");
  await tick();
  assert.equal(d.render().failed, true);
  assert.equal(d.notices.size, 1);
  assert.equal(d.events.size, 1);
  d.toggleWrite(false);
  d.toggleAck(true);
  await d.render().retry();
  assert.equal(d.stored().pending.length, 1);
  assert.equal(d.events.size, 1);
  d.toggleAck(false);
  await d.render().retry();
  assert.equal(d.render().failed, false);
  assert.equal(d.stored().pending.length, 1);
  assert.equal(d.events.size, 0);
  d.unmount();
});

test("a cold queue drains on sign-in, leaves unrelated intents and prompts for an existing expense", async () => {
  const d = device();
  await d.render().connect();
  const saved = d.stored();
  const second = device();
  for (const [key, value] of d.fields) second.fields.set(key, value);
  d.unmount();
  second.events.set("other", { id: "other", name: "unrelated", params: {} });
  second.events.set("purchase", {
    id: "purchase",
    name: action,
    params: { noticeId: "notice", token: saved.token },
    createdAt: Date.now(),
  });
  second.render().onPaymentTap({ id: "purchase", quick: true });
  second.notices.set("notice", { source: "kb", text: message });
  await tick();
  const payment = second.stored().pending[0];
  assert.equal(second.events.size, 1);
  assert.ok(second.events.has("other"));
  second.render({
    entries: [
      { authorId: "me", date: payment.date, content: "동네 카페", amount: 8500, type: "expense" },
    ],
  });
  await tick();
  assert.equal(second.saved.length, 0);
  assert.equal(second.opened[0].id, "purchase");
  assert.match(second.toasts.at(-1), /중복/);
  second.unmount();
});

test("cold delivery and stale events cannot cross accounts, disconnects or the retention window", async () => {
  const d = device();
  await d.render().connect();
  const token = d.binding().token;
  d.deliver("kb", message, Date.now() - 86400000);
  d.deliver("toss", message, Date.now(), "stale");
  d.deliver("kb", "승인된 금액을 확인하세요");
  await tick();
  assert.equal(d.render().lastUnsupported, true);
  assert.equal(d.stored().pending.length, 0);
  d.render().disconnect();
  assert.equal(d.stored(), null);
  await d.render().connect();
  assert.notEqual(d.binding().token, token);
  d.deliver("kb", message, Date.now(), token);
  const previous = d.deliver("shinhan");
  await tick();
  const old = d.render();
  assert.equal(d.stored().pending.length, 1);
  d.render({ userId: "second" });
  old.onPaymentTap({ id: previous, quick: true });
  await tick();
  d.render();
  assert.equal(d.opened.length + d.saved.length, 0);
  assert.equal(d.stored(), null);
  assert.equal(d.binding().token, "");
  d.unmount();
});
