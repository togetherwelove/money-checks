const {
  labels,
  limits,
  scenarios,
  statusText,
  qaJob,
  stepNames,
  githubPage,
} = require("./settings.cjs");
const { quote } = require("./report.cjs");

const suggestions = {
  lint: "표시된 파일의 Biome 규칙 위반을 수정하고 같은 파일을 다시 검사하세요.",
  ios: "공통 타입과 .ios 구현의 인자·반환값을 맞추고 iOS 전용 경로를 다시 검사하세요.",
  android: "공통 타입과 .android 또는 .native 구현의 인자·반환값을 함께 확인하세요.",
  tests: "실패한 단언의 기대값과 실제값을 대조하고 해당 조건을 회귀 테스트로 남기세요.",
  coverage: "검사 공백에 해당하는 경로에 실패를 재현하는 최소 테스트를 추가하세요.",
  build: "앱 식별자·SDK·Gradle 로그를 확인하고 QA APK가 정상 생성된 뒤 화면을 다시 검사하세요.",
};
const allowed = (obj, key) => Object.hasOwn(obj, key);
const connector = "chatgpt-codex-connector[bot]";

async function evidence(github, pull, run) {
  if (!run) return [];
  const { owner, repo } = pull;
  const { data } = await github.rest.actions.listJobsForWorkflowRun({
    owner,
    repo,
    run_id: run.id,
    filter: "latest",
  });
  const job = data.jobs.find(({ name }) => name === qaJob);
  if (!job) return [];
  const items = [];
  const checkId = Number(job.check_run_url?.split("/").pop());
  if (Number.isSafeInteger(checkId) && checkId > 0) {
    const { data: annotations } = await github.rest.checks.listAnnotations({
      owner,
      repo,
      check_run_id: checkId,
      per_page: githubPage,
    });
    for (const { message } of annotations) {
      const [tag, id, status, file, code] = message.split("|");
      if (
        tag !== "pr-qa" ||
        !allowed(statusText, status) ||
        !(allowed(suggestions, id) || allowed(scenarios, id))
      )
        continue;
      items.push({ id, status, file, code });
    }
  }
  for (const step of job.steps ?? []) {
    if (["failure", "cancelled", "timed_out"].includes(step.conclusion)) {
      const checks =
        step.name === stepNames.check ? labels : step.name === stepNames.screens ? scenarios : {};
      if (
        items.some(
          (item) => allowed(checks, item.id) && ["failed", "blocked"].includes(item.status),
        )
      )
        continue;
      items.push({
        id: step.name === stepNames.apk ? "build" : "job",
        status: "blocked",
        file: step.name,
      });
    }
  }
  return items;
}

async function codexNotes(github, pull, sha) {
  const comments = await github.paginate(github.rest.pulls.listReviewComments, {
    ...pull,
    per_page: githubPage,
  });
  return comments
    .filter(
      (item) =>
        item.user?.type === "Bot" &&
        item.user.login === connector &&
        item.commit_id === sha &&
        item.original_commit_id === sha &&
        item.line != null,
    )
    .slice(0, limits.examples)
    .map((item) => "- Codex " + quote(item.path + "#" + item.line) + " " + quote(item.body));
}

async function rejection({ github, pull, pr, run, reason }) {
  // A missing check or review must never turn a rejection into a merge.
  const [qa, codex] = await Promise.allSettled([
    evidence(github, pull, run),
    codexNotes(github, pull, pr.head.sha),
  ]);
  const items = qa.value ?? [];
  const findings = items.filter(({ status }) => status !== "pass");
  const flows = new Set(items.map(({ id }) => id).filter((id) => allowed(scenarios, id)));
  const version = quote(pr.head.sha.slice(0, limits.shortSha));
  const lines = ["## QA 반려 · " + version, ""];
  if (reason) lines.push("소유자가 확인한 증상 · " + quote(reason));
  if (run) {
    const url = "https://github.com/" + pull.owner + "/" + pull.repo + "/actions/runs/" + run.id;
    lines.push("[해당 버전의 검사 기록](" + url + ") · " + quote(run.conclusion ?? run.status));
  } else lines.push("현재 버전과 일치하는 QA 실행 기록이 없습니다.");
  if (qa.status === "rejected") lines.push("상세 검사 결과를 가져오지 못했습니다.");
  for (const { id, status, file, code } of findings.slice(0, limits.examples)) {
    lines.push(
      "- " +
        (labels[id] ?? id) +
        " · " +
        statusText[status] +
        " " +
        quote([file, code].filter(Boolean).join(" ")),
    );
  }
  if (!reason && !findings.length && !codex.value?.length) {
    lines.push("반려 증상과 실패 근거가 없어 구체적인 결함은 아직 확인되지 않았습니다.");
  }
  lines.push(
    "",
    "### 재현 절차",
    "1. PR #" +
      pr.number +
      "의 " +
      version +
      "과 기준 " +
      quote(pr.base.sha.slice(0, limits.shortSha)) +
      "을 사용하세요.",
    "2. 이 버전의 PR QA 기록에서 실패 단계를 열고 같은 입력으로 다시 실행하세요.",
  );
  if (findings.some(({ id }) => allowed(labels, id)) || !flows.size) {
    lines.push(
      "3. 별도 작업 폴더에서 해당 커밋을 체크아웃하고 " +
        quote("corepack pnpm install --frozen-lockfile") +
        " 후 " +
        quote("node tests/prQa/run.cjs " + pr.base.sha + " " + pr.head.sha) +
        "을 실행하세요.",
    );
  }
  for (const id of flows) {
    lines.push("- Android · " + scenarios[id].steps + ". " + scenarios[id].expected);
  }
  lines.push("", "### 수정 제안");
  for (const id of new Set(findings.map((finding) => finding.id))) {
    const suggestion = suggestions[id] ?? scenarios[id]?.suggestion;
    lines.push(
      "- " + (suggestion ?? "실패 단계의 실행 환경과 의존성을 먼저 복구한 뒤 재검사하세요."),
    );
  }
  if (codex.value?.length) lines.push(...codex.value);
  if (codex.status === "rejected")
    lines.push("- Codex 의견을 가져오지 못했습니다. PR 리뷰 탭을 확인하세요.");
  if (!findings.length && !codex.value?.length) {
    lines.push(
      reason
        ? "- 위 증상이 발생하는 입력과 기대 결과를 테스트로 추가한 뒤 해당 처리 분기를 수정하세요."
        : "- 발생 화면, 입력값, 기대 결과와 실제 결과를 먼저 기록한 뒤 해당 조건을 회귀 테스트로 추가하세요.",
    );
  }
  lines.push(
    "",
    "같은 브랜치에 수정 커밋을 올려 재검사하세요. 공통 UI 변경은 iOS 화면도 별도로 확인하세요.",
  );
  return lines.join("\n");
}
module.exports = { rejection };
