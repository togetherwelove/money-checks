const { spawnSync } = require("node:child_process");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { limits, root } = require("./settings.cjs");

function biome({ summary, diagnostics }) {
  const issues = diagnostics
    .filter((item) => item.severity === "error")
    .map((item) => ({
      file: item.location.path.replaceAll("\\", "/"),
      line: item.location.start.line,
      code: item.category,
      message: item.message,
    }));
  if (summary.diagnosticsNotPrinted || summary.errors !== issues.length) {
    throw new Error("Biome 결과가 불완전합니다.");
  }
  return { total: summary.unchanged, skipped: summary.skipped, issues };
}

function execute(id, files, selection, cwd) {
  const args = {
    lint: [
      join(root, "node_modules/@biomejs/biome/bin/biome"),
      "lint",
      "--reporter=json",
      "--max-diagnostics=none",
      ...files,
    ],
    tests: [
      "--test",
      "--test-reporter=" + pathToFileURL(join(__dirname, "testReporter.cjs")),
      "--test-concurrency=" + limits.parallelTests,
      ...files,
    ],
  }[id] ?? [join(__dirname, "platform.cjs"), id, selection];
  const result = spawnSync(process.execPath, args, {
    cwd,
    windowsHide: true,
    encoding: "utf8",
    timeout: limits.check,
    maxBuffer: limits.buffer,
  });
  if (result.error) throw result.error;
  let data;
  try {
    data = JSON.parse(result.stdout);
    if (id === "lint") data = biome(data);
    if (
      (result.status === 0 || (result.status === 1 && data.issues.length)) &&
      Number.isInteger(data.total) &&
      (data.total || data.skipped)
    )
      return data;
  } catch {
    // Report the original tool error instead of a secondary JSON parsing error.
  }
  throw new Error(result.stderr?.trim() || result.stdout?.trim() || "검사 결과를 읽지 못했습니다.");
}

// Ignore shifted line numbers. Keep duplicate counts so a second occurrence is new.
function compare(current, baseline = []) {
  const existing = [];
  const added = [];
  const key = ({ file, code, message }) => JSON.stringify([file, code, message]);
  const remaining = new Map();
  for (const issue of baseline) {
    const name = key(issue);
    remaining.set(name, (remaining.get(name) ?? 0) + 1);
  }
  for (const issue of current) {
    const name = key(issue);
    const count = remaining.get(name);
    if (count) {
      remaining.set(name, count - 1);
      existing.push(issue);
    } else added.push(issue);
  }
  return { added, existing };
}
module.exports = { execute, compare };
