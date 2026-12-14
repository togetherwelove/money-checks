const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");
const jsx = (type, props) => ({ type, props });
const flatten = (node) =>
  Array.isArray(node)
    ? node.flatMap(flatten)
    : node?.props
      ? [node, ...flatten(node.props.children)]
      : [];

const get = (nodes, type) => nodes.find((node) => node.type === type)?.props;
const modifier = (nodes, name) =>
  get(nodes, "DatePicker").modifiers.find((item) => item.name === name)?.value;

function mountPicker(platform) {
  const state = hooks();
  const load = modules({
    react: state.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Pressable: "Trigger",
      Text: "Text",
      Keyboard: { dismiss() {} },
      StyleSheet: { create: (x) => x },
    },
    "@react-native-community/datetimepicker": { __esModule: true, default: "Dialog" },
    "@expo/ui/swift-ui": { Host: "Host", DatePicker: "DatePicker" },
    "@expo/ui/swift-ui/modifiers": Object.fromEntries(
      ["accessibilityLabel", "datePickerStyle", "disabled", "font", "labelsHidden"].map((name) => [
        name,
        (value) => ({ name, value }),
      ]),
    ),
  });
  const { EntryHeaderDatePicker } = load(
    `src/components/entryComposer/EntryHeaderDatePicker${platform === "ios" ? ".ios" : ""}.tsx`,
  );
  return {
    load,
    render: (props) => flatten(state.render(() => EntryHeaderDatePicker(props))),
  };
}

for (const platform of ["ios", "android"]) {
  test(`${platform} keeps the native date picker in the entry sheet`, () => {
    const { load, render } = mountPicker(platform);
    const { EntryComposerUi } = load("src/constants/entryComposer.ts");
    const sheet = render({ selectedDate: "2026-12-31", onSelectDate() {} });
    if (platform === "ios") {
      assert.equal(get(sheet, "Host").style.height, EntryComposerUi.sheetControlSize);
      assert.equal(get(sheet, "Host").matchContents.horizontal, true);
      assert.equal(modifier(sheet, "font").size, EntryComposerUi.sheetFieldFontSize);
      assert.equal(modifier(sheet, "datePickerStyle"), "compact");
      assert.equal(get(sheet, "DatePicker").selection.getDate(), 31);
      assert.equal(get(sheet, "DatePicker").selection.getMonth(), 11);
    } else {
      assert.equal(get(sheet, "Text").children, "2026년 12월 31일(목)");
      assert.equal(get(sheet, "Text").style.fontSize, EntryComposerUi.sheetFieldFontSize);
      assert.equal(get(sheet, "Trigger").style.minHeight, EntryComposerUi.sheetControlSize);
    }
  });

  test(`${platform} preserves local dates and ignores disabled and cancelled changes`, () => {
    const changes = [];
    const { render } = mountPicker(platform);
    const props = { selectedDate: "2026-11-01", onSelectDate: (date) => changes.push(date) };
    if (platform === "ios") {
      get(render(props), "DatePicker").onDateChange(new Date(2026, 10, 12));
      props.disabled = true;
      assert.equal(modifier(render(props), "disabled"), true);
      get(render(props), "DatePicker").onDateChange(new Date(2026, 10, 13));
    } else {
      get(render(props), "Trigger").onPress();
      get(render(props), "Dialog").onChange({ type: "dismissed" }, new Date(2026, 10, 10));
      assert.deepEqual(changes, []);
      get(render(props), "Trigger").onPress();
      get(render(props), "Dialog").onChange({ type: "set" }, new Date(2026, 10, 12));
      assert.equal(get(render(props), "Dialog"), undefined);
      props.disabled = true;
      get(render(props), "Trigger").onPress();
      assert.equal(get(render(props), "Dialog"), undefined);
    }
    assert.deepEqual(changes, ["2026-11-12"]);
  });
}
