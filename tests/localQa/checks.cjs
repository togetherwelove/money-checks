const { spawnSync } = require("node:child_process");
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { paths, limits } = require("./settings.cjs");
const { compareTypes } = require("./compareTypes.cjs");

function command(file, args, options = {}) {
  const result = spawnSync(file, args, {
    cwd: paths.project,
    windowsHide: true,
    timeout: limits.command,
    encoding: "utf8",
    maxBuffer: limits.buffer,
    ...options,
  });
  const log = [result.stdout, result.stderr, result.error?.message]
    .filter(Boolean)
    .join("\n")
    .trim();
  return {
    ok: result.status === 0 && !result.error,
    blocked: Boolean(result.error || result.signal),
    log,
  };
}

function testCounts(log) {
  const counts = Object.fromEntries(
    [...log.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)/gm)].map(
      ([, key, count]) => [key, Number(count)],
    ),
  );
  counts.iosNamed = [...log.matchAll(/^ok \d+ - .*?\bios\b/gim)].length;
  return counts;
}

function runChecks(folder, scope) {
  const selection = join(folder, "scope.json");
  writeFileSync(selection, JSON.stringify(scope, null, 2));
  const checks = [];
  if (scope.lint.length)
    checks.push(["lint", ["node_modules/@biomejs/biome/bin/biome", "lint", ...scope.lint]]);
  for (const [os, files] of Object.entries(scope.types)) {
    if (files.length)
      checks.push([os + "-types", [join(__dirname, "platform.cjs"), os, selection]]);
  }
  if (scope.tests.length)
    checks.push([
      "tests",
      ["--test", "--test-reporter=tap", "--test-concurrency=3", ...scope.tests],
    ]);
  return checks.map(([id, args]) => {
    const { ok, log, blocked } = command(process.execPath, args, { timeout: limits.checks });
    const logFile = id + ".log";
    writeFileSync(join(folder, logFile), log);
    const counts = id === "tests" ? testCounts(log) : undefined;
    const passed =
      ok && (!counts || (counts.pass > 0 && counts.fail === 0 && counts.cancelled === 0));
    const failures = log
      .split(/\r?\n/)
      .filter((line) => /not ok |error TS\d+| × |Error:/.test(line));
    const incomplete =
      blocked ||
      (/Cannot find module|ENOENT|ETIMEDOUT/.test(log) && !ok) ||
      (counts && (!counts.tests || counts.cancelled || counts.skipped || counts.todo));
    let status = incomplete ? "blocked" : passed ? "pass" : "fail";
    if (status === "fail" && id.endsWith("-types")) {
      const os = id.split("-")[0];
      try {
        if (compareTypes(folder, os, log, scope.baseCommit, command)) status = "existing";
      } catch (error) {
        return {
          id,
          status: "blocked",
          logFile,
          detail: "이전 코드와 비교할 수 없습니다. " + error.message,
        };
      }
      return { id, status, logFile, detail: log };
    }
    return {
      id,
      status,
      logFile,
      counts,
      detail:
        status === "pass"
          ? undefined
          : failures.join("\n") || log.slice(-500) || "실행 결과가 없습니다.",
    };
  });
}

module.exports = { command, runChecks, testCounts };
