const { scenarios } = require("./settings.cjs");

const extensions = [".ts", ".tsx", ".js", ".cjs", ".json"];
const channels = { ios: /\.android\./, android: /\.ios\./ };
const startup = new Set([
  "index.ts",
  "src/App.tsx",
  "app.config.ts",
  "tests/prQa/entry.tsx",
  "tests/prQa/device.json",
  "tests/prQa/build.cjs",
  "tests/prQa/buildConfig.cjs",
  "tests/prQa/emulator.cjs",
  "tests/prQa/screenResult.cjs",
]);
const qaFile = /^(?:tests\/prQa[./]|\.github\/workflows\/pr-(?:qa|decision)\.yml$)/;
const sharedConfig =
  /^(?:package\.json|pnpm-lock\.yaml|tsconfig\.json|babel\.config\.js|\.npmrc|patches\/)/;
const isTest = (name) => /^tests\/[^/]+\.test\.cjs$/.test(name);
const typeFile = (name) => /^(?:src\/.*|index|app\.config|tests\/prQa\/entry)\.tsx?$/.test(name);

function dependents(current, previous, os) {
  const graph = new Map();
  const excluded = channels[os];
  const suffixes = ["." + os, ".native", ""];
  function link(source, target) {
    if (!graph.has(source)) graph.set(source, new Set());
    graph.get(source).add(target);
  }
  for (const files of [previous, current]) {
    if (!files) continue;
    const modules = new Map();
    for (const file of Object.keys(files)) {
      if (excluded.test(file)) continue;
      modules.set(file, file);
      if (!extensions.some((ext) => file.endsWith(ext))) continue;
      const base = file.replace(/\.\w+$/, "");
      const name = base.replace(/\.(ios|android|native)$/, "");
      const existing = modules.get(name);
      const rank = (target) => suffixes.findIndex((s) => target.replace(/\.\w+$/, "") === name + s);
      if (!existing || rank(file) < rank(existing)) modules.set(name, file);
    }
    for (const [file, data] of Object.entries(files)) {
      if (excluded.test(file)) continue;
      for (const ref of data.refs) {
        const source = modules.get(ref) ?? modules.get(ref + "/index");
        if (source) link(source, file);
      }
    }
  }
  return graph;
}

function connected(file, graph) {
  const affected = new Set([file]);
  // VM tests often read the app root only as text. Match the module under
  // test and its direct callers. Keep following shared test helpers.
  const callers = graph.get(file);
  for (const name of affected) {
    for (const consumer of graph.get(name) ?? []) {
      if (
        consumer.startsWith("tests/") &&
        !name.startsWith("tests/") &&
        name !== file &&
        (!callers?.has(name) || name === "src/App.tsx")
      )
        continue;
      affected.add(consumer);
    }
  }
  return affected;
}

function selectChecks(changed, current) {
  const types = { ios: new Set(), android: new Set() };
  const screens = new Set();
  const tests = new Set();
  const covered = new Set();
  const lint = changed.filter(
    (file) => current[file] && /^(?:tests|src)\/.*\.(?:tsx?|cjs|json)$/.test(file),
  );
  const removed = changed.filter((file) => !current[file]);
  const baseline = removed.length
    ? {
        ...current,
        ...Object.fromEntries(removed.map((file) => [file, { refs: [] }])),
      }
    : undefined;
  const names = Object.keys(current);
  const qaTests = names.filter((name) => name.startsWith("tests/prQa") && isTest(name));
  for (const [os, excluded] of Object.entries(channels)) {
    const graph = dependents(current, baseline, os);
    for (const file of changed) {
      if (excluded.test(file)) continue;
      const affected = connected(file, graph);
      if (sharedConfig.test(file))
        for (const name of names) {
          if ((typeFile(name) || isTest(name)) && !excluded.test(name)) affected.add(name);
        }
      if (qaFile.test(file)) for (const test of qaTests) affected.add(test);
      for (const name of affected) {
        if (!current[name]) continue;
        if (typeFile(name)) types[os].add(name);
        if (isTest(name)) {
          tests.add(name);
          covered.add(file);
        }
      }
      if (os === "android")
        for (const [name, scenario] of Object.entries(scenarios)) {
          if (startup.has(file) || scenario.roots.some((root) => affected.has(root))) {
            screens.add(name);
            covered.add(file);
          }
        }
    }
  }
  return {
    changed,
    lint,
    types: { ios: [...types.ios].sort(), android: [...types.android].sort() },
    tests: [...tests].sort(),
    screens: [...screens].sort(),
    missing: changed.filter((file) => !covered.has(file)),
  };
}

module.exports = { selectChecks };
