const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks, entry, currencyMock } = require("./annualReportHelpers.cjs");

const tick = () => new Promise((resolve) => setImmediate(resolve));
function setup(fetchLedgerEntriesPage) {
  const state = hooks();
  const jsx = (type, props) => ({ type, props });
  const load = modules({
    react: state.react,
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    "react-native": {
      ActivityIndicator: "Loading",
      Text: "Text",
      View: "View",
      StyleSheet: { create: (x) => x },
    },
    "src/lib/ledgerEntries.ts": { fetchLedgerEntriesPage },
    "src/lib/currencyPreference.ts": currencyMock,
    "src/constants/uiStyles.ts": { getNoteTextStyle: () => ({}) },
    "src/components/ActionButton.tsx": { ActionButton: "Button" },
    "src/components/appSettings/SettingsGroup.tsx": {
      SettingsGroup: "Group",
      SettingsHeading: "Heading",
    },
    "src/components/appSettings/SettingsRow.tsx": { SettingsRow: "Row" },
    "src/components/AppIcons.tsx": { Feather: "Feather" },
  });
  const { RecentFrequentEntryPicker } = load(
    "src/components/entryComposer/RecentFrequentEntryPicker.tsx",
  );
  const added = [];
  const props = { bookId: "book", saved: [entry("already")], onAdd: (item) => added.push(item.id) };
  const render = () => {
    const section = state.render(() => RecentFrequentEntryPicker(props));
    assert.equal(section.type, "View");
    const [heading, body] = section.props.children;
    assert.equal(heading.props.title, "최근 내역에서 추가");
    return body;
  };
  return {
    render,
    props,
    added,
    unmount: state.unmount,
    limit: load("src/constants/ledgerQueries.ts").LedgerQueryConfig.allEntriesPageSize,
  };
}

test("recent picker retries just the newest book page, excludes favorites and adds only the selected entry", async () => {
  const requests = [];
  const picker = setup(async (bookId, params) => {
    requests.push({ bookId, ...params });
    if (requests.length === 1) throw new Error("offline");
    return { entries: [entry("already"), entry("add", { content: "점심" })] };
  });
  assert.equal(picker.render().type, "Loading");
  await tick();
  const retry = picker.render().props.children[1];
  assert.equal(retry.props.label, "다시 시도");
  retry.props.onPress();
  assert.equal(picker.render().type, "Loading");
  await tick();
  const rows = picker.render().props.children[1].props.children;
  assert.equal(rows.length, 1);
  const row = rows[0].type(rows[0].props);
  assert.equal(row.type, "Row");
  assert.equal(row.props.label, "점심");
  assert.equal(row.props.description, "2026-01-15 · 식비 · 김이름");
  const [amount, add] = row.props.trailing.props.children;
  assert.equal(amount.props.numberOfLines, 1);
  assert.match(row.props.accessibilityLabel, /자주 쓰는 내역에 추가/);
  assert.equal(row.props.leading, undefined);
  assert.equal(add.props.name, "plus-circle");
  assert.equal(row.props.onLongPress, undefined);
  assert.equal(picker.added.length, 0);
  row.props.onPress();
  assert.deepEqual(picker.added, ["add"]);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].bookId, "book");
  assert.equal(requests[1].ascending, false);
  assert.equal(requests[1].limit, picker.limit);
  picker.props.saved.push(entry("add"));
  assert.match(picker.render().props.children, /모두 추가/);
  picker.props.saved.pop();
  assert.equal(picker.render().props.children[1].props.children[0].props.entry.id, "add");
  assert.equal(requests.length, 2);
  picker.unmount();
});

test("switching books or dismissing the picker aborts stale reads without exposing another book", async () => {
  const requests = [];
  const picker = setup(
    (bookId, { signal }) => new Promise((resolve) => requests.push({ bookId, signal, resolve })),
  );
  picker.render();
  await tick();
  picker.props.bookId = "second";
  picker.render();
  await tick();
  assert.ok(requests[0].signal.aborted);
  requests[0].resolve({ entries: [entry("wrong")] });
  requests[1].resolve({ entries: [] });
  await tick();
  assert.match(picker.render().props.children, /먼저 내역/);
  picker.props.bookId = "third";
  picker.render();
  await tick();
  picker.unmount();
  assert.ok(requests[2].signal.aborted);
});
