const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { modules, hooks } = require("./annualReportHelpers.cjs");

const appSource = fs.readFileSync("src/App.tsx", "utf8");
const tree = ts.createSourceFile(
  "App.tsx",
  appSource,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
let handler;
function visit(node) {
  if (ts.isVariableDeclaration(node) && node.name.getText(tree) === "handleSaveEntry")
    handler = node.initializer.getText(tree);
  ts.forEachChild(node, visit);
}
visit(tree);
assert.ok(handler);
const code = ts.transpileModule(`const save = ${handler};`, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;

function setup(values = new Map()) {
  const h = hooks();
  const f = {
    props: { userId: "user", bookId: "book", isFree: true, isReady: true },
    appState: { currentState: "active" },
    date: "2026-12-13",
    events: [],
    errors: [],
    attempts: [],
    storage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
    values,
    present: async () => true,
    write: async () => [{ id: "new" }],
    unmount: h.unmount,
  };
  const load = modules({
    react: { ...h.react, useLayoutEffect: h.react.useEffect },
    "react-native": { AppState: f.appState },
    "src/utils/calendar.ts": { toIsoDate: () => f.date },
    "src/lib/appStorage.ts": { appStorage: f.storage },
    "src/lib/logAppError.ts": { logAppError: (_, __, context) => f.errors.push(context.step) },
  });
  f.props.presentAd = (...args) => {
    f.attempts.push(args);
    f.events.push("ad");
    return f.present();
  };
  const { useDailyFirstEntryAd } = load("src/hooks/useDailyFirstEntryAd.ts");
  const { useSheetTransition } = load("src/hooks/useSheetTransition.ts");
  f.render = () =>
    h.render(() => {
      f.sheet = useSheetTransition();
      f.ad = useDailyFirstEntryAd({ ...f.props, isEntryOpen: f.sheet.isOpen });
    });
  f.render();
  f.sheet.setOpen(true);
  f.render();
  f.state = {
    activeBook: { id: f.props.bookId },
    entries: [],
    draft: { date: "2025-01-01", amount: "100", content: "Lunch", categoryId: "food" },
    handleSaveEntry: async () => {
      f.events.push("write");
      const saved = await f.write();
      f.events.push("result");
      return saved;
    },
  };
  f.save = vm.runInNewContext(`${code}\nsave;`, {
    currentScreen: "calendar",
    ledgerState: f.state,
    entrySaveInProgress: { current: false },
    canSubmitDraft: (draft) => !!draft.amount,
    recordEntrySaved: () => f.ad.recordEntrySaved(),
    runEntrySaveSideEffects: (_saved, _entries, action) => f.events.push(action),
    logAppError: (_, __, context) => f.errors.push(context.step),
    showNativeToast: (text) => f.events.push(text),
    isLedgerEditConflict: (error) => error.message === "ledger_entry_conflict",
    fetchLatestLedgerEntry: async (_book, id) => ({ id, amount: 15000 }),
    resolveLedgerSaveErrorMessage: () => "failure",
  });
  return f;
}

test("new entries commit and notify before the first ad, which waits for sheet dismissal", async () => {
  assert.doesNotMatch(appSource, /onSaveEntry=|onScreenAppear=|isEntrySheetOpen/);
  assert.match(appSource, /onSave=\{handleSaveEntry\}/);
  assert.match(appSource, /composerSheet\.closeAfterDismiss\(showEntryAdAfterDismiss\)/);
  for (const fromClipboard of [false, true]) {
    const f = setup();
    const incoming = fromClipboard ? { ...f.state.draft, content: "Clipboard" } : f.state.draft;
    let finishWrite;
    f.write = () =>
      new Promise((resolve) => {
        finishWrite = resolve;
      });
    const pending = f.save(incoming);
    assert.equal(await f.save(incoming), false);
    assert.deepEqual(f.events, ["write"]);
    assert.equal(f.values.size, 0);
    finishWrite([{ id: 1 }, { id: 2 }]);
    assert.equal(await pending, true);
    assert.deepEqual(f.events, ["write", "result", "create"]);
    assert.deepEqual([...f.values.values()], [f.date]);
    f.sheet.closeAfterDismiss(f.ad.showEntryAdAfterDismiss);
    f.render();
    assert.equal(f.sheet.isPresented, true);
    assert.equal(f.attempts.length, 0);
    f.sheet.onDismiss();
    f.sheet.onDismiss();
    f.ad.showEntryAdAfterDismiss();
    assert.deepEqual(f.attempts, [["daily-first-entry-save"]]);
    assert.deepEqual(f.events, ["write", "result", "create", "ad"]);
    f.unmount();
  }
});

test("continuing several entries defers the only ad until a final close or completed save", async () => {
  assert.match(appSource, /onClose: closeComposer/);
  assert.match(appSource, /onComplete=\{closeComposer\}/);
  const f = setup();
  for (const amount of ["1200", "2300", "3400"]) {
    assert.equal(await f.save({ ...f.state.draft, amount }), true);
    f.render();
    assert.equal(f.sheet.isOpen, true);
    assert.equal(f.attempts.length, 0);
  }
  f.write = async () => [];
  assert.equal(await f.save(f.state.draft), false);
  assert.equal(f.attempts.length, 0);
  f.sheet.closeAfterDismiss(f.ad.showEntryAdAfterDismiss);
  f.render();
  assert.equal(f.attempts.length, 0);
  f.sheet.onDismiss();
  f.sheet.onDismiss();
  assert.deepEqual(f.attempts, [["daily-first-entry-save"]]);
  assert.equal(f.values.size, 1);
  f.unmount();
});

test("reopening the composer during dismissal drops the interrupted ad for the entire day", async () => {
  const f = setup();
  assert.equal(await f.save(f.state.draft), true);
  f.sheet.closeAfterDismiss(f.ad.showEntryAdAfterDismiss);
  f.render();
  f.sheet.setOpen(true);
  f.sheet.onDismiss();
  f.render();
  assert.equal(f.sheet.isOpen, true);
  assert.equal(await f.save(f.state.draft), true);
  f.sheet.closeAfterDismiss(f.ad.showEntryAdAfterDismiss);
  f.render();
  f.sheet.onDismiss();
  assert.equal(f.values.size, 1);
  assert.equal(f.attempts.length, 0);
  f.unmount();
});

test("a save finishing after the entry screen closed cannot advertise on a later transition", async () => {
  const f = setup();
  let finish;
  f.write = () =>
    new Promise((resolve) => {
      finish = resolve;
    });
  const saving = f.save(f.state.draft);
  f.sheet.setOpen(false);
  f.render();
  f.sheet.onDismiss();
  f.render();
  finish([{ id: "new" }]);
  assert.equal(await saving, true);
  f.ad.showEntryAdAfterDismiss();
  assert.equal(f.attempts.length, 0);
  assert.equal(f.values.size, 1);
  f.unmount();
});

test("invalid, read-only, empty, failed and edited entries preserve the first new save", async () => {
  const f = setup();
  assert.equal(await f.save({ amount: "" }), false);
  f.state.isReadOnlyDueToPlanLimit = true;
  assert.equal(await f.save(f.state.draft), false);
  f.state.isReadOnlyDueToPlanLimit = false;
  assert.deepEqual(f.events, []);
  f.write = async () => [];
  assert.equal(await f.save(f.state.draft), false);
  f.write = async () => {
    throw Error("offline");
  };
  assert.equal(await f.save(f.state.draft), false);
  f.write = async () => [{}];
  assert.equal(await f.save(f.state.draft, { id: "existing" }), true);
  f.ad.showEntryAdAfterDismiss();
  assert.equal(f.events.filter((event) => event === "update").length, 1);
  assert.equal(f.values.size, 0);
  assert.equal(f.attempts.length, 0);
  assert.equal(await f.save(f.state.draft), true);
  f.ad.showEntryAdAfterDismiss();
  assert.equal(f.attempts.length, 1);
  f.unmount();
});

test("the local save day is shared across books and restarts but scoped to each account", async () => {
  const f = setup();
  await f.save(f.state.draft);
  f.ad.showEntryAdAfterDismiss();
  await f.save(f.state.draft);
  f.ad.showEntryAdAfterDismiss();
  assert.equal(f.attempts.length, 1);
  f.props.bookId = "another";
  f.render();
  f.ad.recordEntrySaved();
  f.ad.showEntryAdAfterDismiss();
  assert.equal(f.attempts.length, 1);
  f.unmount();

  const restart = setup(f.values);
  assert.equal(await restart.save(restart.state.draft), true);
  restart.ad.showEntryAdAfterDismiss();
  assert.equal(restart.attempts.length, 0);
  restart.props.userId = "second";
  restart.render();
  restart.ad.recordEntrySaved();
  restart.ad.showEntryAdAfterDismiss();
  assert.equal(restart.attempts.length, 1);
  restart.date = "2026-12-14";
  restart.ad.recordEntrySaved();
  restart.ad.showEntryAdAfterDismiss();
  assert.equal(restart.attempts.length, 2);
  restart.unmount();
});

test("an ad already completed before upgrading still counts for the day", async () => {
  const f = setup(
    new Map([["money-checks.ads.daily-first-entry-save.completed.v3.user", "2026-12-13"]]),
  );
  assert.equal(await f.save(f.state.draft), true);
  f.ad.showEntryAdAfterDismiss();
  assert.equal(f.attempts.length, 0);
  f.unmount();
});

test("Plus, background, no fill, SDK failures and initialization never block or defer a save", async () => {
  for (const mode of ["plus", "background", "uninitialized", "no-fill", "error"]) {
    const f = setup();
    if (mode === "plus") f.props.isFree = false;
    if (mode === "uninitialized") f.props.isReady = false;
    if (mode === "background") f.appState.currentState = "background";
    f.render();
    f.present = async () => {
      if (mode === "error") throw Error("SDK unavailable");
      return false;
    };
    assert.equal(await f.save(f.state.draft), true);
    f.appState.currentState = "active";
    f.props.isReady = true;
    f.render();
    f.ad.showEntryAdAfterDismiss();
    await new Promise(setImmediate);
    assert.equal(f.values.size, mode === "plus" ? 0 : 1);
    assert.equal(await f.save(f.state.draft), true);
    f.ad.showEntryAdAfterDismiss();
    assert.equal(f.events.filter((event) => event === "create").length, 2);
    assert.equal(f.attempts.length, ["error", "no-fill"].includes(mode) ? 1 : 0);
    assert.deepEqual(f.errors, mode === "error" ? ["show_first_entry_ad"] : []);
    f.unmount();
  }
});

test("stale dismissals cannot present after switching account, book, tier, day or app state", async () => {
  for (const change of [
    (f) => {
      f.props.userId = "other";
    },
    (f) => {
      f.props.bookId = "other";
    },
    (f) => {
      f.props.isFree = false;
    },
    (f) => {
      f.date = "2026-12-14";
    },
    (f) => {
      f.appState.currentState = "background";
    },
    (f) => {
      f.props.isReady = false;
    },
    (f) => f.unmount(),
  ]) {
    const f = setup();
    const dismiss = f.ad.showEntryAdAfterDismiss;
    assert.equal(await f.save(f.state.draft), true);
    change(f);
    f.render();
    dismiss();
    assert.equal(f.attempts.length, 0);
    f.unmount();
  }
});

test("local storage failures never turn a successful save into an error or cause repeated ads", async () => {
  for (const operation of ["getItem", "setItem"]) {
    const f = setup();
    f.storage[operation] = () => {
      throw Error("storage unavailable");
    };
    for (let count = 0; count < 2; count++) {
      assert.equal(await f.save(f.state.draft), true);
      f.ad.showEntryAdAfterDismiss();
    }
    assert.deepEqual(f.errors, ["record_first_entry_save"]);
    assert.equal(f.attempts.length, 0);
    assert.equal(f.events.filter((event) => event === "create").length, 2);
    f.unmount();
  }
});

test("a synchronous ad error or missing response cannot block the next save", async () => {
  for (const mode of ["throw", "silent"]) {
    const f = setup();
    f.present = () => {
      if (mode === "throw") throw Error("native ad unavailable");
      return new Promise(() => {});
    };
    assert.equal(await f.save(f.state.draft), true);
    f.sheet.closeAfterDismiss(f.ad.showEntryAdAfterDismiss);
    f.render();
    f.sheet.onDismiss();
    f.render();
    assert.equal(f.sheet.isPresented, false);
    f.sheet.setOpen(true);
    f.render();
    assert.equal(await f.save(f.state.draft), true);
    f.sheet.closeAfterDismiss(f.ad.showEntryAdAfterDismiss);
    f.sheet.onDismiss();
    assert.equal(f.attempts.length, 1);
    assert.deepEqual(f.events, ["write", "result", "create", "ad", "write", "result", "create"]);
    assert.deepEqual(f.errors, mode === "throw" ? ["show_first_entry_ad"] : []);
    f.unmount();
  }
});
