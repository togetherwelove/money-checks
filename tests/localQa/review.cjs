const { join } = require("node:path");
const { paths } = require("./settings.cjs");
const { latest, readReport, owner } = require("./report.cjs");
const { capture, differences } = require("./snapshot.cjs");

function digest(report, remaining) {
  if (!report || report.owner !== owner) return { status: "완료된 변경 검사 없음", remaining };
  return {
    verdict: report.verdict,
    finishedAt: report.finishedAt,
    remaining,
    evidence: join(paths.logs, report.run, "report.md"),
    changed: report.scope.changed,
    selectedTests: report.scope.tests.length,
    tests: report.results.find((item) => item.id === "tests")?.counts,
    checks: Object.fromEntries(report.results.map((item) => [item.id, item.status])),
    iosRuntime: report.iosRuntime,
    tasks: report.tasks,
  };
}

if (require.main === module) {
  const previous = readReport(paths.baseline)?.files;
  const remaining = differences(capture(previous), previous);
  console.log(JSON.stringify(digest(readReport(latest), remaining), null, 2));
}
module.exports = { digest };
