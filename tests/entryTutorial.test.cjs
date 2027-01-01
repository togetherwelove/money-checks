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
    "../../constants/entryComposer": { EntryComposerCopy: { sheetTitle: "내역 등록" } },
  });
  const { EntryComposerSheet } = load("src/components/entryComposer/EntryComposerSheet.tsx");
  const { hasSeenTutorial } = load("src/lib/screenTutorial.ts");
  const events = [];
  const props = {
    visible: true,
    isNewEntry: true,
    saving: false,
    children: "draft",
    onClose: () => events.push("close"),
    onShow: (hints) => events.push(hints ? "focus with hints" : "focus"),
    onDismiss: () => events.push("dismiss"),
  };
  const render = () => ui.render(() => EntryComposerSheet(props)).props;
  return { events, props, render, hasSeenTutorial };
}

test("new entries focus immediately with inline guidance once, editing never consumes it", () => {
  const { props, render, events, hasSeenTutorial } = sheet();
  props.isNewEntry = false;
  render().onShow();
  assert.deepEqual(events, ["focus"]);
  assert.equal(hasSeenTutorial("entry"), false);
  render().onDismiss();
  props.isNewEntry = true;
  render().onShow();
  assert.equal(render().children.props.children, "draft");
  assert.equal(render().requiresCloseConfirmation, false);
  assert.equal(hasSeenTutorial("entry"), true);
  assert.equal(hasSeenTutorial("calendar"), false);
  assert.deepEqual(events, ["focus", "dismiss", "focus with hints"]);
  render().onDismiss();
  render().onShow();
  assert.equal(events.at(-1), "focus");
});

test("system back still asks before abandoning a draft without a tutorial gate", () => {
  const { props, render, events } = sheet();
  props.requiresCloseConfirmation = true;
  render().onShow();
  assert.equal(render().requiresCloseConfirmation, true);
  render().onClose();
  assert.deepEqual(events, ["focus with hints", "close"]);
});

test("dismissal from outside the sheet never focuses the hidden input or consumes the guide", () => {
  const { props, render, events, hasSeenTutorial } = sheet();
  props.visible = false;
  render().onShow();
  render().onDismiss();
  assert.deepEqual(events, ["dismiss"]);
  assert.equal(hasSeenTutorial("entry"), false);
});

test("lifting a category temporarily blocks sheet dismissal and scrolling without discarding input", () => {
  const { props, render } = sheet();
  for (const dragging of [false, true, false]) {
    props.draggingCategory = dragging;
    const sheetProps = render();
    assert.equal(sheetProps.dismissible, !dragging);
    assert.equal(sheetProps.children.props.scrollEnabled, !dragging);
    assert.equal(sheetProps.children.props.children, "draft");
  }
  props.saving = true;
  assert.equal(render().dismissible, false);
});
