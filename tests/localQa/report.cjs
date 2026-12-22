const {
  existsSync,
  readFileSync,
  realpathSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { join, dirname } = require("node:path");
const { limits, paths } = require("./settings.cjs");

const latest = join(paths.logs, "latest.json");
const owner = "money-checks-local-qa";
const runPattern = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z$/;
const labels = { pass: "통과", fail: "확인 필요", blocked: "검사 불가", existing: "기존 오류" };

function readReport(file) {
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
}

function markdown(report) {
  const { scope } = report;
  const lines = [
    "# 알뜰 변경 QA · " + report.verdict,
    "",
    report.finishedAt,
    "",
    "변경 파일 " +
      scope.changed.length +
      "개 · 연관 테스트 파일 " +
      scope.tests.length +
      "개 · [검사 범위](scope.json)",
    "",
    "iOS 타입 검사 대상 " +
      scope.types.ios.length +
      "개 · Android 타입 검사 대상 " +
      scope.types.android.length +
      "개",
    "iOS 기기 실행은 미검증입니다. Android 화면 검사는 아래에 표시된 시나리오만 대상으로 합니다.",
    "게스트와 샘플 데이터만 사용합니다. 실제 로그인, 서버 저장, 결제는 검사 범위에서 제외합니다.",
    "",
    "| 검사 | 결과 |",
    "|---|---|",
  ];
  for (const result of report.results) {
    const counts = result.counts;
    const summary = counts?.tests ? " (" + counts.pass + "/" + counts.tests + ")" : "";
    lines.push("| " + result.id + " | " + labels[result.status] + summary + " |");
  }
  for (const task of report.tasks) {
    lines.push(
      "",
      "## " + task.id,
      "",
      "### 재현 절차",
      "",
      task.reproduce,
      "",
      "### 확인 근거",
      "",
      "~~~",
      task.evidence || "로그를 확인하세요.",
      "~~~",
      "",
      "### 후속 개발 지시문",
      "",
      task.instruction,
    );
    if (task.log) lines.push("", "[실행 로그](" + task.log + ")");
    if (task.previous)
      lines.push("", "[이전 코드에서도 재현됨](" + task.previous + ") · " + scope.baseCommit);
  }
  for (const result of report.results.filter((item) => item.images?.length)) {
    lines.push("", "## " + result.id, "", result.steps, "", result.related.join(" · "), "");
    for (const image of result.images) {
      lines.push("- [" + image.split("/").at(-1) + "](<" + image + ">)");
    }
  }
  lines.push("", "## 변경 파일", "", ...scope.changed.map((file) => "- " + file));
  return lines.join("\n") + "\n";
}

function runs() {
  if (!existsSync(paths.logs)) return [];
  return readdirSync(paths.logs, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && runPattern.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

function saveReport(folder, report, baseline) {
  const json = JSON.stringify(report, null, 2);
  writeFileSync(join(folder, "report.md"), markdown(report));
  writeFileSync(join(folder, "report.json"), json);
  const pending = latest + ".new";
  writeFileSync(pending, json);
  renameSync(pending, latest);
  if (baseline) {
    writeFileSync(
      paths.baseline + ".new",
      JSON.stringify({ owner, run: report.run, commit: report.commit, files: baseline }),
    );
    renameSync(paths.baseline + ".new", paths.baseline);
  }
  for (const run of runs().slice(0, -limits.history)) {
    const path = join(paths.logs, run);
    const old = readReport(join(path, "report.json"));
    if (
      old?.owner === owner &&
      old.run === run &&
      dirname(realpathSync(path)) === realpathSync(paths.logs)
    ) {
      rmSync(path, { recursive: true });
    }
  }
}

module.exports = { latest, owner, readReport, markdown, saveReport };
