const assert = require("node:assert/strict");
const { test } = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");

function sheet() {
  const ui = hooks();
  const jsx = (type, props) => ({ type, props });
  const load = modules({
    react: ui.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "../NativeSelectionSheet": { NativeSelectionSheet: "Sheet" },
    "../KeyboardAwareScrollView": { KeyboardAwareScrollView: "Form" },
    "../tutorial/ScreenTutorial": { ScreenTutorial: "Guide" },
    "../../constants/entryComposer": { EntryComposerCopy: { sheetTitle: "내역 등록" } },
  });
  const { EntryComposerSheet } = load("src/components/entryComposer/EntryComposerSheet.tsx");
  const { finishTutorial, hasSeenTutorial } = load("src/lib/screenTutorial.ts");
  const events = [];
  const props = {
    visible: true,
    isNewEntry: true,
    saving: false,
    children: "draft",
    onClose: () => events.push("close"),
    onShow: () => events.push("focus"),
    onDismiss: () => events.push("dismiss"),
  };
  const render = () => ui.render(() => EntryComposerSheet(props)).props;
  return { events, props, render, finishTutorial, hasSeenTutorial };
}

test("only a new entry defers focus until the embedded guide finishes; editing stays immediate", () => {
  const { props, render, events, finishTutorial, hasSeenTutorial } = sheet();
  props.isNewEntry = false;
  render().onShow();
  assert.equal(render().children[1], null);
  assert.deepEqual(events, ["focus"]);
  assert.equal(hasSeenTutorial("entry"), false);
  render().onDismiss();
  props.isNewEntry = true;
  render().onShow();
  assert.deepEqual(events, ["focus", "dismiss"]);
  const [form, guide] = render().children;
  assert.equal(form.props.children, "draft");
  assert.equal(guide.props.screen, "entry");
  assert.equal(render().requiresCloseConfirmation, true);
  finishTutorial("entry");
  guide.props.onFinish();
  assert.equal(render().children[1], null);
  assert.equal(render().requiresCloseConfirmation, false);
  assert.deepEqual(events, ["focus", "dismiss", "focus"]);
  render().onDismiss();
  render().onShow();
  assert.equal(render().children[1], null);
  assert.deepEqual(events.slice(-2), ["dismiss", "focus"]);
});

test("system back skips only the entry guide, then returns control to the existing draft", () => {
  const { props, render, events, hasSeenTutorial } = sheet();
  props.requiresCloseConfirmation = true;
  render().onShow();
  render().onClose();
  assert.equal(hasSeenTutorial("entry"), true);
  assert.equal(hasSeenTutorial("calendar"), false);
  assert.deepEqual(events, ["focus"]);
  assert.equal(render().children[0].props.children, "draft");
  assert.equal(render().requiresCloseConfirmation, true);
  render().onClose();
  assert.deepEqual(events, ["focus", "close"]);
});

test("dismissal from outside the sheet never focuses the hidden input or consumes the guide", () => {
  const { props, render, events, hasSeenTutorial } = sheet();
  render().onShow();
  props.visible = false;
  assert.equal(render().children[1], null);
  render().onDismiss();
  assert.deepEqual(events, ["dismiss"]);
  assert.equal(hasSeenTutorial("entry"), false);
});
