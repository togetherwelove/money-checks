const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const { verifyDevice } = require("./localQa/device.cjs");
const { device } = require("./localQa/settings.cjs");
const { markdown } = require("./localQa/report.cjs");
const { runAndroid, scenarios, startupFailure } = require("./localQa/flows.cjs");
const { testCounts } = require("./localQa/checks.cjs");
const { checkManifest } = require("./localQa/package.cjs");
const { digest } = require("./localQa/review.cjs");
const { differences, references } = require("./localQa/snapshot.cjs");
const { selectChecks } = require("./localQa/impact.cjs");
const { judge, status, tasks } = require("./localQa/verdict.cjs");
const { diagnostics } = require("./localQa/compareTypes.cjs");

test("change detection includes new, edited and removed files exactly once", () => {
  const before = { removed: { hash: "a" }, changed: { hash: "a" }, same: { hash: "a" } };
  const after = { new: { hash: "b" }, changed: { hash: "b" }, same: before.same };
  assert.deepEqual(differences(after, before), ["changed", "new", "removed"]);
  assert.deepEqual(differences(after, after), []);
  assert.equal(digest(undefined, []).verdict, undefined);
});

test("QA rejects release, development and online packages", () => {
  const approved = "package: name='" + device.package + "'";
  assert.doesNotThrow(() => checkManifest(approved));
  assert.throws(() => checkManifest("package: name='com.chanwook.moneychecks'"));
  assert.throws(() => checkManifest("package: name='com.chanwook.moneychecks.dev'"));
  assert.throws(() =>
    checkManifest(approved + "\nuses-permission: name='android.permission.INTERNET'"),
  );
});

test("QA rejects physical devices and unrelated emulators before changing settings", () => {
  const api = String(device.androidApi);
  assert.throws(() => verifyDevice("", api));
  assert.throws(() => verifyDevice("Personal", api));
  assert.throws(() => verifyDevice(device.name, "unverified"));
  assert.doesNotThrow(() => verifyDevice(device.name, api));
});

test("the verdict separates a defect, coverage gap and blocked verification", () => {
  const pass = { id: "tests", status: "pass" };
  const failure = { id: "ios-types", status: "fail", detail: "mismatch" };
  assert.equal(judge([pass], []), status.pass);
  assert.equal(judge([pass], ["uncovered.ts"]), status.develop);
  assert.equal(judge([failure], []), status.reject);
  assert.equal(judge([{ ...failure, status: "existing" }], []), status.develop);
  assert.equal(judge([{ id: "android", status: "blocked" }], []), status.pending);
  assert.equal(judge([failure, { id: "source", status: "blocked" }], []), status.pending);
  assert.match(tasks([failure], [])[0].instruction, /iOS/);
});

test("an existing type error is the same after a line move but not a property change", () => {
  const diagnostic = "src/ui.tsx(15,1): error TS2322: wrong argument\n  Missing 'title'.";
  const current = diagnostics(diagnostic);
  assert.equal(current.size, 1);
  assert.deepEqual(current, diagnostics(diagnostic.replace("15,1", "7,3")));
  assert.notDeepEqual(current, diagnostics(diagnostic.replace("title", "color")));
  const badge = 'src/ui.tsx(5,1): error TS2322: name: "icon" | "badge"';
  assert.deepEqual(
    diagnostics(badge),
    diagnostics(badge.replace('"icon" | "badge"', '"badge" | "icon"')),
  );
  assert.notDeepEqual(diagnostics(badge), diagnostics(badge.replace("badge", "button")));
});

test("unrelated changes never trigger an Android build, device or test", async () => {
  const ios = "src/Badge.ios.tsx";
  const android = "src/Badge.android.tsx";
  const guest = "src/app/GuestApp.tsx";
  const unit = "tests/badge.test.cjs";
  const files = {
    [ios]: { refs: [] },
    [android]: { refs: [] },
    [guest]: { refs: ["src/Badge"] },
    [unit]: { refs: [ios, android] },
    "tests/other.test.cjs": { refs: [] },
  };
  const selected = selectChecks([ios], files);
  assert.deepEqual(selected.tests, [unit]);
  assert.deepEqual(selected.types.android, []);
  assert.deepEqual(selected.screens, []);
  assert.deepEqual(await runAndroid(undefined, selected.screens), []);
  assert.deepEqual(selectChecks([android], files).screens, ["guest"]);
  assert.deepEqual(selectChecks([unit], files).tests, [unit]);
  assert.deepEqual(selectChecks([unit], files).screens, []);
  const after = { ...files };
  delete after[ios];
  assert.deepEqual(selectChecks([ios], after, files).tests, [unit]);
});

test("VM paths include platform templates, but a mock does not create coverage", () => {
  const vmTest = "tests/sample.test.cjs";
  const text = 'const mocks = {"src/Mock.ts": {}}; load("src/Badge.tsx");';
  assert.deepEqual(references(vmTest, text), ["src/Badge.tsx"]);
  const template = "load(`src/Badge.${platform}.tsx`)";
  assert.deepEqual(references(vmTest, template), ["src/Badge.ios.tsx", "src/Badge.android.tsx"]);
});

test("code-only iOS checks cannot be reported as a simulator run", () => {
  const results = [{ id: "ios-types", status: "pass" }];
  const scope = selectChecks([], {});
  const summary = markdown({ scope, results, tasks: [], verdict: judge(results, []) });
  assert.match(summary, /iOS.+미검증/);
  const counts = testCounts(
    "ok 1 - ios picker\nok 2 - Android\n# tests 2\n# pass 2\n# fail 0\n# cancelled 0",
  );
  assert.equal(counts.iosNamed, 1);
  assert.equal(counts.pass, counts.tests);
});

test("only an ADB startup error without test evidence is eligible for a retry", () => {
  const startup = "Failed to start adb server on port 5037";
  assert.equal(startupFailure(startup, false, []), true);
  assert.equal(startupFailure(startup, true, []), false);
  assert.equal(startupFailure(startup, false, ["member.png"]), false);
  assert.equal(startupFailure("Assertion failed", false, []), false);
});

test("local QA flows start only the test package and retain final screenshot evidence", () => {
  for (const [id, scenario] of Object.entries(scenarios)) {
    const source = readFileSync(join(__dirname, "localQa", "flows", id + ".yaml"), "utf8");
    assert.match(source, /^appId: \$\{QA_APP\}/);
    assert.ok(source.includes("takeScreenshot: " + scenario.finalImage.replace(".png", "")));
    assert.doesNotMatch(source, /openLink|runScript|http:|https:|assertWithAI|evalScript/);
  }
});
