const {
  limits,
  runName,
  shaPattern,
  target,
  workflow,
  qaJob,
  stepNames,
  githubPage,
} = require("./settings.cjs");
const { rejection } = require("./rejection.cjs");

const command = new RegExp(
  "^/(통과|반려)[ \\t]+([a-f0-9]{" + limits.shortSha + ",40})(?:\\s+([\\s\\S]+))?$",
  "i",
);
function parse(body) {
  const match = command.exec(body?.trim());
  if (!match || (match[1] === "통과" && match[3])) return null;
  return { approve: match[1] === "통과", prefix: match[2].toLowerCase(), reason: match[3]?.trim() };
}

function validatePr(pr, prefix, repo) {
  if (
    pr.state !== "open" ||
    pr.merged ||
    pr.base.ref !== target ||
    pr.base.repo.id !== repo.id ||
    !shaPattern.test(pr.head.sha) ||
    !shaPattern.test(pr.base.sha) ||
    !pr.head.sha.startsWith(prefix)
  ) {
    throw new Error("열린 main PR과 최신 커밋 번호를 확인하세요.");
  }
}

async function currentRun(github, repo, pr) {
  const { data } = await github.rest.actions.listWorkflowRuns({
    ...repo,
    workflow_id: workflow,
    event: "pull_request",
    head_sha: pr.head.sha,
    per_page: githubPage,
  });
  const title = runName(pr.number, pr.head.sha, pr.base.sha);
  return data.workflow_runs
    .filter(
      (run) =>
        run.event === "pull_request" &&
        run.head_sha === pr.head.sha &&
        run.display_title === title &&
        run.path === ".github/workflows/" + workflow &&
        run.head_repository?.id === pr.head.repo?.id &&
        (!run.pull_requests?.length ||
          run.pull_requests.some(({ number }) => number === pr.number)),
    )
    .sort((a, b) => b.id - a.id)[0];
}

function validateSteps(jobs) {
  const qa = jobs.find((job) => job.name === qaJob);
  const result = (name) => qa?.steps?.find((step) => step.name === name)?.conclusion;
  const apk = result(stepNames.apk);
  const screens = result(stepNames.screens);
  if (
    qa?.conclusion !== "success" ||
    result(stepNames.check) !== "success" ||
    !["success", "skipped"].includes(apk) ||
    screens !== apk
  ) {
    throw new Error("필수 검사 성공 기록이 없습니다.");
  }
}

function requireSuccess(run, pr, comment) {
  if (
    pr.draft ||
    pr.mergeable !== true ||
    !run ||
    run.status !== "completed" ||
    run.conclusion !== "success" ||
    !(Date.parse(run.updated_at) <= Date.parse(comment.created_at))
  ) {
    throw new Error(
      "현재 main과 PR의 QA가 성공한 다음 새 통과 댓글을 작성하세요. 초안·충돌은 먼저 해소하세요.",
    );
  }
}

async function decide({ github, context }) {
  const { action, issue, comment, repository } = context.payload;
  const owner = repository.owner;
  const decision = parse(comment?.body);
  if (
    action !== "created" ||
    !issue?.pull_request ||
    !decision ||
    owner.type !== "User" ||
    comment.user?.type !== "User" ||
    owner.id !== comment.user.id
  )
    return "무시";
  const repo = context.repo;
  const pull = { ...repo, pull_number: issue.number };
  const thread = { ...repo, issue_number: issue.number };
  const marker = "<!-- pr-qa-rejection-" + comment.id + " -->";
  const getPr = async () => {
    const { data } = await github.rest.pulls.get(pull);
    validatePr(data, decision.prefix, repository);
    return data;
  };
  const current = async () => {
    const all = await github.paginate(github.rest.issues.listComments, {
      ...thread,
      since: new Date(Date.parse(comment.created_at) - 1000).toISOString(),
      per_page: githubPage,
    });
    const live = all.find((item) => item.id === comment.id && item.user.id === owner.id);
    if (
      !live ||
      live.body !== comment.body ||
      live.updated_at !== comment.updated_at ||
      all.some((item) => item.id > comment.id && item.user.id === owner.id && parse(item.body))
    ) {
      throw new Error("삭제·수정되었거나 더 최근 판정이 있는 댓글입니다.");
    }
    return !all.some(
      (item) => item.user.login === "github-actions[bot]" && item.body.includes(marker),
    );
  };

  const pr = await getPr();
  if (!decision.approve) {
    const run = await currentRun(github, repo, pr).catch(() => undefined);
    const body = await rejection({ github, pull, pr, run, reason: decision.reason });
    const latest = await getPr();
    if (latest.head.sha !== pr.head.sha || latest.base.sha !== pr.base.sha)
      throw new Error("검사 버전이 변경되었습니다.");
    if (await current())
      await github.rest.issues.createComment({ ...thread, body: body + "\n\n" + marker });
    return "반려";
  }

  if (context.sha !== pr.base.sha) throw new Error("판정 이후 main이 변경되었습니다.");
  const run = await currentRun(github, repo, pr);
  requireSuccess(run, pr, comment);
  const {
    data: { jobs },
  } = await github.rest.actions.listJobsForWorkflowRun({
    ...repo,
    run_id: run.id,
    filter: "latest",
  });
  validateSteps(jobs);
  const latest = await getPr();
  const verified = await currentRun(github, repo, latest);
  requireSuccess(verified, latest, comment);
  if (
    verified.id !== run.id ||
    verified.run_attempt !== run.run_attempt ||
    latest.head.sha !== pr.head.sha ||
    latest.base.sha !== pr.base.sha ||
    !(await current())
  )
    throw new Error("판정 중 검사 대상이 변경되었습니다.");
  const { data } = await github.rest.pulls.merge({
    ...pull,
    sha: pr.head.sha,
    merge_method: "squash",
  });
  if (!data.merged) throw new Error("GitHub에서 병합을 허용하지 않았습니다.");
  return "병합 완료";
}
module.exports = { decide, parse };
