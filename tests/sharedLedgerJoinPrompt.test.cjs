const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks } = require("./annualReportHelpers.cjs");
const { loadSettings, renderTree, nodes, native } = require("./settingsViews.cjs");

function setup(platform, onJoin) {
  const h = hooks(),
    prompts = [],
    drafts = [];
  const load = loadSettings(
    {
      react: { ...require("react"), ...h.react, useLayoutEffect: h.react.useEffect },
      "react-native": {
        ...native,
        Alert: { prompt: (...args) => prompts.push(args) },
        Keyboard: { dismiss() {} },
      },
      "src/components/ActionButton.tsx": { ActionButton: "Button" },
      "src/components/NativeSelectionSheet.tsx": { NativeSelectionSheet: "Sheet" },
    },
    platform,
  );
  const { SharedLedgerJoinCard } = load(
    "src/components/sharedLedgerPanel/SharedLedgerJoinCard.tsx",
  );
  const { AppMessages } = load("src/constants/messages.ts");
  const props = {
    shareCodeInput: "OLD",
    onChangeShareCodeInput: (value) => drafts.push(value),
    onJoin,
  };
  const read = (type) =>
    h.render(() => nodes(renderTree(SharedLedgerJoinCard(props)))).find((n) => n.type === type)
      ?.props;
  assert.equal(read("Button").label, AppMessages.accountJoinTitle);
  return { h, props, read, prompts, drafts };
}

test("iOS confirms the edited code and keeps the action pending until the request finishes", async () => {
  let finish;
  const joined = [];
  const { h, read, prompts, drafts } = setup("ios", (code) => {
    joined.push(code);
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  const pending = read("Button").onPress();
  let settled = false;
  pending.then(() => {
    settled = true;
  });
  assert.equal(prompts[0][4], "OLD");
  prompts[0][2][1].onPress("NEW");
  await new Promise(setImmediate);
  assert.deepEqual(joined, ["NEW"]);
  assert.deepEqual(drafts, ["NEW"]);
  assert.equal(settled, false);
  finish();
  await pending;
  assert.equal(settled, true);
  h.unmount();
});

test("cancelling the native prompt preserves the draft and never submits a join request", async () => {
  const joined = [];
  const { h, read, prompts, drafts } = setup("ios", (code) => joined.push(code));
  const pending = read("Button").onPress();
  prompts[0][2][0].onPress();
  await pending;
  assert.deepEqual(joined, []);
  assert.deepEqual(drafts, []);
  h.unmount();
});

test("Android submits one normalized code only after dismissal and cancels without losing the old draft", async () => {
  const joined = [];
  const { h, props, read, prompts, drafts } = setup("android", (code) => joined.push(code));
  const cancelled = read("Button").onPress();
  assert.equal(read("TextInput").value, "OLD");
  read("TextInput").onChangeText("other");
  read("Sheet").onClose();
  read("Sheet").onDismiss();
  await cancelled;
  assert.deepEqual(drafts, []);
  assert.deepEqual(joined, []);

  const pending = read("Button").onPress();
  assert.equal(read("TextInput").value, "OLD");
  read("TextInput").onChangeText("   ");
  assert.equal(read("Sheet").action.disabled, true);
  read("TextInput").onChangeText(" 0123 4567 89ab cdef");
  assert.equal(read("TextInput").value, "0123456789ABCDEF");
  read("Sheet").action.onPress();
  assert.equal(read("Sheet").isOpen, false);
  assert.deepEqual(joined, []);
  read("Sheet").onDismiss();
  await pending;
  assert.deepEqual(drafts, ["0123456789ABCDEF"]);
  assert.deepEqual(joined, drafts);
  assert.equal(prompts.length, 0);
  props.disabled = true;
  await read("Button").onPress();
  assert.equal(read("Sheet"), undefined);
  h.unmount();
});

test("unmounting the Android input sheet releases its pending action without joining", async () => {
  const { h, read } = setup("android", () => assert.fail("unexpected join"));
  const pending = read("Button").onPress();
  assert.ok(read("Sheet").isOpen);
  h.unmount();
  await pending;
});
