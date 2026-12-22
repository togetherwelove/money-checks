const { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { paths } = require("./settings.cjs");
const { capture, differences } = require("./snapshot.cjs");
const { selectChecks } = require("./impact.cjs");
const { revision } = require("./compareTypes.cjs");
const { judge, status, tasks } = require("./verdict.cjs");
const { runChecks } = require("./checks.cjs");
const { runAndroid } = require("./flows.cjs");
const { latest, owner, readReport, saveReport } = require("./report.cjs");

function lockRun() {
  mkdirSync(paths.logs, { recursive: true });
  const lock = join(paths.logs, "running.pid");
  if (existsSync(lock)) {
    const pid = Number(readFileSync(lock, "utf8"));
    if (!Number.isSafeInteger(pid) || pid <= 0) throw new Error("QA 잠금 파일 확인 필요");
    try {
      process.kill(pid, 0);
      throw new Error("다른 QA 검사가 진행 중입니다.");
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
      unlinkSync(lock);
    }
  }
  writeFileSync(lock, String(process.pid), { flag: "wx" });
  return () => unlinkSync(lock);
}

function summary(scope) {
  return {
    changed: scope.changed.length,
    tests: scope.tests.length,
    screens: scope.screens,
    ios: scope.types.ios.length,
    android: scope.types.android.length,
    missing: scope.missing,
  };
}

async function main(mode) {
  if (mode && !["--plan", "--retry"].includes(mode))
    throw new Error("지원하지 않는 QA 옵션입니다.");
  const unlock = mode === "--plan" ? () => {} : lockRun();
  try {
    const startedAt = new Date().toISOString();
    const baseline = readReport(paths.baseline);
    const last = readReport(latest);
    if (baseline && baseline.owner !== owner) throw new Error("QA 기준 파일을 확인하세요.");
    const current = capture(baseline?.files);
    const changed = differences(current, baseline?.files);
    if (!changed.length && mode !== "--retry") {
      console.log(JSON.stringify({ skipped: true, reason: "변경 없음", previous: last?.verdict }));
      return;
    }
    const retry = mode === "--retry";
    if (
      retry &&
      (!last ||
        baseline?.run !== last.run ||
        changed.some((file) => !last.scope.changed.includes(file)))
    ) {
      throw new Error("이전 검사 밖의 변경이 있습니다. 옵션 없이 변경 검사를 실행하세요.");
    }
    const scope =
      retry && !changed.length
        ? last.scope
        : selectChecks(retry ? last.scope.changed : changed, current, baseline?.files);
    const commit = revision();
    scope.baseCommit ??= retry ? last.scope.baseCommit : (baseline?.commit ?? commit);
    if (mode === "--plan") {
      console.log(
        JSON.stringify({ ...summary(scope), files: changed, selected: scope.tests }, null, 2),
      );
      return;
    }
    const run = startedAt.replace(/[:.]/g, "-");
    const folder = join(paths.logs, run);
    mkdirSync(folder);
    const results = runChecks(folder, scope);
    const stable = () => !differences(capture(current), current).length;
    const ready = !scope.screens.length || stable();
    if (ready && scope.screens.length) results.push(...(await runAndroid(folder, scope.screens)));
    const sameFiles = ready && stable();
    if (!sameFiles) {
      results.push({
        id: "source",
        status: "blocked",
        detail: "검사 중 소스가 변경되어 재검사가 필요합니다.",
      });
    } else {
      results.push({ id: "source", status: "pass" });
    }
    const report = {
      owner,
      run,
      commit,
      startedAt,
      finishedAt: new Date().toISOString(),
      scope,
      iosRuntime: "unverified",
      results,
      verdict: judge(results, scope.missing),
      tasks: tasks(results, scope.missing),
    };
    saveReport(folder, report, sameFiles ? current : undefined);
    console.log(
      JSON.stringify(
        {
          verdict: report.verdict,
          run,
          ...summary(scope),
          checks: results.map(({ id, status, counts }) => ({ id, status, counts })),
          evidence: join(folder, "report.md"),
          iosRuntime: report.iosRuntime,
        },
        null,
        2,
      ),
    );
    if (report.verdict !== status.pass)
      process.exitCode = report.verdict === status.pending ? 2 : 1;
  } finally {
    unlock();
  }
}

if (require.main === module) {
  main(process.argv[2]).catch((error) => {
    console.error(error.message);
    process.exitCode = 2;
  });
}
