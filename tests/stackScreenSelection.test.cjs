const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");

async function setup() {
  const { StackRouter, CommonActions, StackActions } = await import("@react-navigation/routers");
  const router = StackRouter({ initialRouteName: "calendar" });
  const options = {
    routeNames: [
      "calendar",
      "charts",
      "assets",
      "all-entries",
      "all-menu",
      "share",
      "app-settings",
      "notification-settings",
      "help",
      "help-faq",
      "entry-sheet",
    ],
    routeParamList: {},
    routeGetIdList: {},
  };
  let state = router.getInitialState(options);
  const actions = [];
  const navigation = {
    getRootState: () => state,
    dispatch(action) {
      actions.push(action);
      assert.equal(action.target, state.key);
      state = router.getStateForAction(state, action, options);
      assert.ok(state);
    },
  };
  const { navigateToSingleInstanceStackScreen } = modules({
    "@react-navigation/native": { CommonActions, StackActions },
  })("src/app/navigateToStackScreen.ts");
  return {
    actions,
    routes: () => state.routes,
    navigate: (screen, params) => navigateToSingleInstanceStackScreen(navigation, screen, params),
    goBack: () => navigation.dispatch({ ...CommonActions.goBack(), target: state.key }),
    dismiss: () => navigation.dispatch({ ...StackActions.pop(1), target: state.key }),
  };
}

test("repeated sheet presentations, X, native swipe and notification returns keep the same home instance", async () => {
  const ui = await setup();
  const original = ui.routes()[0];
  for (let cycle = 0; cycle < 50; cycle++) {
    for (const screen of ["charts", "assets"]) {
      ui.navigate(screen);
      ui.navigate(screen);
      assert.deepEqual(
        ui.routes().map((r) => r.name),
        ["calendar", screen],
      );
      if (cycle % 2 === 0) ui.goBack();
      else ui.dismiss();
      assert.equal(ui.routes()[0].key, original.key);
      assert.equal(ui.routes().length, 1);
    }
  }
  ui.navigate("charts");
  ui.navigate("calendar");
  assert.equal(ui.routes().length, 1);
  assert.equal(ui.routes()[0].key, original.key);
  assert.ok(ui.actions.every((action) => action.type !== "RESET"));
});

test("analysis filters stay on their original sheet and never replace or modify the calendar", async () => {
  const ui = await setup();
  ui.navigate("charts");
  const chart = ui.routes()[1];
  for (const requestId of [1, 2]) {
    const filter = {
      bookId: "book",
      requestId,
      entryType: "expense",
      categories: [{ id: "food", label: "식비" }],
    };
    ui.navigate("charts", { reportCategoryFilter: filter });
    assert.equal(ui.actions.at(-1).type, "SET_PARAMS");
    assert.equal(ui.routes().length, 2);
    assert.equal(ui.routes()[1].key, chart.key);
    assert.equal(ui.routes()[1].params.reportCategoryFilter, filter);
    assert.equal(ui.routes()[0].params, undefined);
  }
  ui.dismiss();
  ui.navigate("charts");
  assert.equal(ui.routes()[1].params, undefined);
});

test("search, menu, sharing, settings and nested help return to their original routes", async () => {
  const ui = await setup();
  const original = ui.routes()[0].key;
  ui.navigate("all-entries", { autoFocusSearch: true });
  assert.equal(ui.routes()[1].params.autoFocusSearch, true);
  ui.goBack();
  ui.navigate("all-menu");
  const menu = ui.routes()[1].key;
  for (const screen of ["app-settings", "notification-settings", "share"]) {
    ui.navigate(screen);
    assert.equal(ui.routes()[2].name, screen);
    ui.goBack();
    assert.equal(ui.routes().at(-1).key, menu);
  }
  ui.navigate("help");
  const help = ui.routes().at(-1).key;
  ui.navigate("help-faq");
  ui.navigate("help");
  assert.equal(ui.actions.at(-1).type, "POP_TO");
  assert.equal(ui.routes().at(-1).key, help);
  ui.navigate("calendar");
  assert.equal(ui.routes().length, 1);
  assert.equal(ui.routes()[0].key, original);
});
