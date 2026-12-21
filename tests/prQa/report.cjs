const { appendFileSync } = require("node:fs");
const { labels, limits, scenarios, statusText } = require("./settings.cjs");

function inline(value) {
  return String(value)
    .replace(/[\x00-\x1f\x7f\x60|<>@]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limits.lineLength);
}
const quote = (value) => "\x60" + inline(value) + "\x60";
const blocking = ({ status }) => status === "failed" || status === "blocked";

function summary(scope, checks) {
  const head = scope.head.slice(0, limits.shortSha);
  const lines = [
    "## 변경 범위 QA",
    "검사한 커밋 " + quote(scope.head) + " · main " + quote(scope.base),
    "",
    "| 검사 | 결과 | 대상 수 | 기존 오류 | 새 오류 | 건너뜀 |",
    "|---|---|---:|---:|---:|---:|",
  ];
  for (const { id, status, total, existing, added, skipped } of checks) {
    lines.push(
      "| " +
        [
          labels[id],
          statusText[status],
          total ?? "—",
          existing?.length ?? "—",
          added?.length ?? "—",
          skipped ?? "—",
        ].join(" | ") +
        " |",
    );
  }
  if (!checks.length) lines.push("| 정적 검사·테스트 | 적용 대상 없음 | 0 | — | — | — |");
  lines.push(
    "",
    "변경 파일 " + scope.changed.length + "개 · 연관 테스트 파일 " + scope.tests.length + "개",
  );
  for (const check of checks) {
    if (check.status === "pass") continue;
    lines.push("", "### " + labels[check.id] + " · " + statusText[check.status]);
    if (check.detail) lines.push(quote(check.detail));
    for (const kind of ["added", "existing"]) {
      for (const issue of check[kind]?.slice(0, limits.examples) ?? []) {
        lines.push(
          "- " +
            (kind === "added" ? "신규 " : "기존 ") +
            quote(issue.file + "#" + issue.line) +
            " " +
            quote(issue.code + " " + issue.message),
        );
      }
    }
  }
  lines.push(
    "",
    "### 확인이 필요한 범위",
    "- iOS는 코드와 타입을 검사하며 시뮬레이터·실기기 화면은 검증하지 않습니다.",
    "- Android는 아래에 선택된 화면만 오프라인 샘플로 검사합니다. 실제 결제·로그인·저장은 제외합니다.",
    "- 연결된 테스트나 화면 시나리오가 없는 변경 " + scope.missing.length + "개",
  );
  for (const file of scope.missing.slice(0, limits.examples)) lines.push("  - " + quote(file));
  for (const flow of scope.screens) lines.push("- Android 검사 대상 · " + scenarios[flow].steps);
  if (!scope.screens.length) lines.push("- Android 화면 검사 대상 없음");
  lines.push(
    "",
    "### 저장소 소유자 판정",
    "PR의 Codex 리뷰와 이 작업의 최종 상태를 확인하세요. 기존 오류와 검사 공백은 직접 판단합니다.",
    checks.some(blocking)
      ? "새 오류 또는 실행 실패가 있어 병합할 수 없습니다."
      : "최종 성공 후 병합하려면 PR에 " + quote("/통과 " + head) + " 댓글을 작성하세요.",
    "반려하려면 " +
      quote("/반려 " + head + " 재현한 증상") +
      " 형식으로 작성하세요. 증상은 생략할 수 있습니다.",
    "",
  );
  return lines.join("\n");
}

function publish(markdown) {
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown + "\n");
  else console.log(markdown);
}

function notice(id, status, file = "", code = "") {
  const message = ["pr-qa", id, status, inline(file), inline(code)]
    .join("|")
    .replaceAll("%", "%25");
  if (process.env.GITHUB_ACTIONS) console.log("::notice title=PR QA::" + message);
}
module.exports = { blocking, inline, quote, summary, publish, notice };
