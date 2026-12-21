const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { root, scenarios, workflow, runName } = require("./prQa/settings.cjs");
const { references } = require("./prQa/references.cjs");
const { selectChecks } = require("./prQa/impact.cjs");
const { compare } = require("./prQa/diagnostics.cjs");
const { validateManifest } = require("./prQa/build.cjs");
const { blocking, summary } = require("./prQa/report.cjs");
const device = require("./prQa/device.json");
const { assertionKey, hasEvidence } = require("./prQa/screenResult.cjs");

const fixture = {
  "src/value.ios.ts": [],
  "src/value.native.ts": [],
  "src/shared.ts": [],
  "src/app/GuestApp.tsx": ["src/value", "src/shared"],
  "src/feature.ts": ["src/shared"],
  "tests/featureHelper.cjs": ["src/feature.ts"],
  "tests/feature.test.cjs": ["tests/featureHelper.cjs"],
  "tests/unrelated.test.cjs": [],
  "tests/prQa.test.cjs": [],
};

test("Maestro can nest screenshots, but requires both evidence files", (t) => {
  const { mkdirSync, mkdtempSync, rmSync, writeFileSync, realpathSync } = require("node:fs");
  const { dirname, basename } = require("node:path");
  const folder = mkdtempSync(join(root, ".qa-proof-"));
  t.after(() => {
    if (
      dirname(realpathSync(folder)) === realpathSync(root) &&
      basename(folder).startsWith(".qa-proof-")
    ) {
      rmSync(folder, { recursive: true });
    }
  });
  const target = join(folder, "Guest calendar", "takeScreenshot");
  mkdirSync(target, { recursive: true });
  const image = scenarios.guest.image;
  writeFileSync(join(target, image), "screenshot fixture");
  assert.equal(hasEvidence(folder, image), false);
  writeFileSync(join(folder, "result.xml"), "<testsuites/>");
  assert.equal(hasEvidence(folder, image), true);
  assert.equal(hasEvidence(folder, scenarios.composer.image), false);
});

test("only the exact same failed screen assertion is eligible for baseline comparison", () => {
  const step = {
    command: { assertConditionCommand: { visible: "sample" } },
    metadata: { status: "FAILED", error: { message: "Assertion is false" } },
  };
  const key = assertionKey([step]);
  assert.ok(key);
  assert.notEqual(key, assertionKey([{ metadata: { status: "COMPLETED" } }, step]));
  assert.equal(
    assertionKey([{ ...step, metadata: { status: "FAILED", error: { message: "Timeout" } } }]),
    undefined,
  );
  assert.equal(assertionKey([{ ...step, command: { launchAppCommand: {} } }]), undefined);
  assert.equal(assertionKey([]), undefined);
});
function scope(...files) {
  return selectChecks(
    files,
    Object.fromEntries(Object.entries(fixture).map(([name, refs]) => [name, { refs }])),
  );
}

test("platform overrides affect the matching runtime only", () => {
  const ios = scope("src/value.ios.ts");
  assert.deepEqual(ios.types.android, []);
  assert.deepEqual(ios.screens, []);
  assert.ok(ios.types.ios.includes("src/app/GuestApp.tsx"));
  const native = scope("src/value.native.ts");
  assert.ok(!native.types.ios.includes("src/app/GuestApp.tsx"));
  assert.deepEqual(native.screens, ["guest"]);
});

test("shared import, test helper, rename and deletion have traceable coverage", () => {
  const shared = scope("src/shared.ts");
  assert.deepEqual(shared.tests, ["tests/feature.test.cjs"]);
  assert.deepEqual(shared.screens, ["guest"]);
  for (const files of Object.values(shared.types)) assert.ok(files.includes("src/feature.ts"));
  const removed = selectChecks(["src/old.ts", "src/new.ts"], {
    "src/new.ts": { refs: [] },
    "tests/old.test.cjs": { refs: ["src/old.ts"] },
  });
  assert.deepEqual(removed.tests, ["tests/old.test.cjs"]);
  assert.deepEqual(removed.lint, ["src/new.ts"]);
  assert.deepEqual(removed.missing, ["src/new.ts"]);
  assert.deepEqual(scope("README.md").missing, ["README.md"]);
  assert.deepEqual(scope(".github/workflows/" + workflow).tests, ["tests/prQa.test.cjs"]);
});

test("detect VM fixtures and runtime imports without matching unrelated mock names", () => {
  const extracted = references(
    "tests/form.test.cjs",
    'const mock = {"src/ignore.ts":1}; load("src/form.ts"); require("./fixture.cjs");',
  );
  assert.deepEqual(extracted.sort(), ["src/form.ts", "tests/fixture.cjs"]);
  assert.deepEqual(references("src/app/GuestApp.tsx", 'import { date } from "../date";'), [
    "src/date",
  ]);
});

test("a repeated diagnostic counts as new while a moved line does not", () => {
  const issue = { file: "src/value.ts", line: 5, code: "TS2322", message: "incompatible" };
  const moved = { ...issue, line: 10 };
  assert.deepEqual(compare([moved, issue], [issue]), { existing: [moved], added: [issue] });
  assert.deepEqual(compare([{ ...issue, code: "TS2304" }], [issue]).existing, []);
  for (const status of ["blocked", "failed"]) assert.ok(blocking({ status }));
  for (const status of ["existing", "gap", "pass"]) assert.ok(!blocking({ status }));
});

test("report makes missing coverage, tested revision and owner commands visible", () => {
  const target = { ...scope("README.md"), head: "a".repeat(40), base: "b".repeat(40) };
  const output = summary(target, []);
  assert.ok(output.includes("/통과 aaaaaaaaaaaa"));
  assert.ok(output.includes("/반려 aaaaaaaaaaaa"));
  assert.match(output, /iOS.*실기기/);
  assert.match(output, /README\.md/);
  assert.doesNotMatch(summary(target, [{ id: "tests", status: "blocked" }]), /\/통과 /);
  assert.equal(runName(9, target.head, target.base), "QA #9 " + target.head + " " + target.base);
});

test("offline APK identity, screen completion checks and GitHub privilege boundaries", () => {
  const manifest = "package: name='" + device.package + "'";
  validateManifest(manifest);
  assert.throws(() =>
    validateManifest(manifest + "\nuses-permission: android.permission.INTERNET"),
  );
  assert.throws(() => validateManifest("package: name='other'"));
  for (const [name, scenario] of Object.entries(scenarios)) {
    const flow = readFileSync(join(root, "tests/prQa/flows", name + ".yaml"), "utf8");
    assert.ok(flow.includes("takeScreenshot: " + scenario.image.replace(".png", "")));
  }
  const read = (file) => readFileSync(join(root, ".github/workflows", file), "utf8");
  const qa = read(workflow);
  const decision = read("pr-decision.yml");
  assert.match(qa, /types: \[opened, synchronize, reopened, ready_for_review, edited\]/);
  assert.match(qa, /contents: read/);
  assert.match(qa, /name: 변경 범위 검사/);
  assert.match(qa, new RegExp("avd-name: " + device.emulator));
  assert.ok(qa.includes('"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"'));
  assert.ok(qa.includes('"platforms;android-37.0"'));
  assert.match(qa, new RegExp("build-tools;" + device.buildTools));
  assert.doesNotMatch(qa, /: write|secrets\.|pull_request_target|schedule:|self-hosted/);
  assert.match(decision, /issue_comment:/);
  assert.match(decision, /ref: \$\{\{ github\.sha \}\}/);
  assert.doesNotMatch(decision, /pull_request\.head|pnpm install|secrets\.|checkout.+pull\//);
  for (const action of (qa + decision).matchAll(/uses: ([^\s]+)/g))
    assert.match(action[1], /@[0-9a-f]{40}$/);
});
