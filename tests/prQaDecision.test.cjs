const { test } = require("node:test");
const assert = require("node:assert/strict");
const { decide, parse } = require("./prQa/decision.cjs");
const { runName, workflow } = require("./prQa/settings.cjs");

const head = "a".repeat(40);
const base = "b".repeat(40);
const other = "c".repeat(40);
const pass = "/통과 " + head.slice(0, 12);
const reject = "/반려 " + head.slice(0, 12);
const now = "2026-12-22T00:02:00Z";
const before = "2026-12-22T00:01:00Z";

function fixture(body = pass) {
  const owner = { id: 5, type: "User", login: "owner" };
  const repository = { id: 7, owner };
  const issue = { number: 11, pull_request: {} };
  const comment = { id: 101, created_at: now, updated_at: now, body, user: { ...owner } };
  const context = {
    sha: base,
    repo: { owner: owner.login, repo: "test" },
    payload: { action: "created", issue, repository, comment },
  };
  const pr = {
    number: issue.number,
    state: "open",
    draft: false,
    mergeable: true,
    base: { sha: base, ref: "main", repo: repository },
    head: { sha: head, repo: repository },
  };
  const run = {
    id: 18,
    run_attempt: 1,
    status: "completed",
    conclusion: "success",
    updated_at: before,
    event: "pull_request",
    path: ".github/workflows/" + workflow,
    head_sha: head,
    head_repository: repository,
    pull_requests: [issue],
    display_title: runName(pr.number, head, base),
  };
  const job = {
    name: "PR QA",
    conclusion: "success",
    check_run_url: "https://api.github.com/repos/owner/test/check-runs/1",
    steps: [
      { name: "변경 범위 검사", conclusion: "success" },
      { name: "Android QA APK", conclusion: "skipped" },
      { name: "Android 화면 검사", conclusion: "skipped" },
    ],
  };
  const events = {
    comments: [{ ...comment }],
    notes: [],
    runs: [run],
    annotations: [],
    merges: [],
    posted: [],
  };
  const api = {
    pulls: {
      get: async () => ({ data: structuredClone(pr) }),
      listReviewComments: async () => events.notes,
      merge: async (args) => {
        events.merges.push(args);
        return { data: { merged: true } };
      },
    },
    issues: {
      listComments: async () => events.comments,
      createComment: async (args) => events.posted.push(args),
    },
    actions: {
      listWorkflowRuns: async (query) => {
        assert.equal(query.workflow_id, workflow);
        assert.equal(query.event, "pull_request");
        return { data: { workflow_runs: structuredClone(events.runs) } };
      },
      listJobsForWorkflowRun: async () => ({ data: { jobs: [job] } }),
    },
    checks: { listAnnotations: async () => ({ data: events.annotations }) },
  };
  const github = { rest: api, paginate: (method, params) => method(params) };
  return {
    ...events,
    context,
    comment,
    issue,
    pr,
    run,
    job,
    api,
    act: () => decide({ github, context }),
  };
}

test("owner command requires the tested prefix and an unambiguous pass", () => {
  for (const bad of [
    "/통과",
    "/통과 abc",
    "/통과 main",
    pass + " 취소",
    pass + "\n" + reject,
    "확인 " + pass,
    "/통과 " + head + "a",
  ])
    assert.equal(parse(bad), null);
  assert.equal(parse("/통과 " + head.toUpperCase()).prefix, head);
  assert.equal(parse(reject + "\n이름 잘림").reason, "이름 잘림");
});

test("merge only the reviewed head once with squash, allowing existing findings and gaps", async () => {
  const f = fixture();
  f.annotations.push(
    { message: "pr-qa|ios|existing|src/a.ts|TS2322" },
    { message: "pr-qa|coverage|gap|src/b.ts|" },
  );
  assert.equal(await f.act(), "병합 완료");
  assert.deepEqual(f.merges, [
    { owner: "owner", repo: "test", pull_number: 11, sha: head, merge_method: "squash" },
  ]);
  assert.equal(f.posted.length, 0);
});

test("non-owner, edited event, ordinary issue, bot and unrelated comment are inert", async () => {
  for (const alter of [
    (f) => {
      f.comment.user.id++;
    },
    (f) => {
      f.context.payload.action = "edited";
    },
    (f) => {
      delete f.issue.pull_request;
    },
    (f) => {
      f.comment.user.type = "Bot";
    },
    (f) => {
      f.comment.body = "좋아요";
    },
  ]) {
    const f = fixture();
    alter(f);
    assert.equal(await f.act(), "무시");
    assert.equal(f.merges.length + f.posted.length, 0);
  }
});

test("never merge on stale, cancelled, incomplete, unrelated, failed or superseded evidence", async (t) => {
  const cases = {
    "different head": (f) => {
      f.pr.head.sha = other;
    },
    "QA result for an earlier commit": (f) => {
      f.run.head_sha = other;
    },
    "different base": (f) => {
      f.pr.base.sha = other;
    },
    "wrong target": (f) => {
      f.pr.base.ref = "develop";
    },
    closed: (f) => {
      f.pr.state = "closed";
    },
    draft: (f) => {
      f.pr.draft = true;
    },
    conflict: (f) => {
      f.pr.mergeable = false;
    },
    failed: (f) => {
      f.run.conclusion = "failure";
    },
    cancelled: (f) => {
      f.run.conclusion = "cancelled";
    },
    running: (f) => {
      f.run.status = "in_progress";
    },
    missing: (f) => {
      f.runs.length = 0;
    },
    "different PR": (f) => {
      f.run.pull_requests = [{ number: 22 }];
    },
    "wrong workflow": (f) => {
      f.run.path = ".github/workflows/other.yml";
    },
    "unrelated fork": (f) => {
      f.run.head_repository = { id: 123 };
    },
    "old approval": (f) => {
      f.run.updated_at = "2026-12-22T00:03:00Z";
    },
    "newer failed run": (f) => {
      f.runs.push({ ...f.run, id: 25, conclusion: "failure" });
    },
    "skipped QA": (f) => {
      f.job.steps[0].conclusion = "skipped";
    },
    "updated comment": (f) => {
      f.comments[0].body = reject;
    },
    "deleted comment": (f) => {
      f.comments.length = 0;
    },
    "later rejection": (f) => {
      f.comments.push({ ...f.comment, id: 102, body: reject });
    },
    "QA restarted during approval": (f) => {
      f.api.actions.listJobsForWorkflowRun = async () => {
        f.run.run_attempt++;
        return { data: { jobs: [f.job] } };
      };
    },
    "head moved during review": (f) => {
      f.api.actions.listJobsForWorkflowRun = async () => {
        f.pr.head.sha = other;
        return { data: { jobs: [f.job] } };
      };
    },
  };
  for (const [name, alter] of Object.entries(cases))
    await t.test(name, async () => {
      const f = fixture();
      alter(f);
      await assert.rejects(f.act);
      assert.equal(f.merges.length + f.posted.length, 0);
    });
});

test("rejection quotes current Codex findings and emulator steps without executing PR content", async () => {
  const f = fixture(reject + " @everyone 긴 이름 잘림");
  f.run.conclusion = "failure";
  f.annotations.push({ message: "pr-qa|composer|failed|large|Assertion FAILED" });
  const note = {
    user: { type: "Bot", login: "chatgpt-codex-connector[bot]" },
    commit_id: head,
    original_commit_id: head,
    path: "src/member.tsx",
    line: 14,
    body: "너비를 확인하세요.",
  };
  f.notes.push(
    note,
    { ...note, original_commit_id: other, body: "무관한 내용" },
    { ...note, user: { type: "User" }, body: "잘못된 계정" },
  );
  assert.equal(await f.act(), "반려");
  const { body } = f.posted[0];
  for (const word of [
    "재현 절차",
    "수정 제안",
    "긴 이름 잘림",
    "대상 구성원",
    "너비를 확인하세요.",
    "actions/runs/18",
  ])
    assert.ok(body.includes(word));
  assert.doesNotMatch(body, /무관한 내용|잘못된 계정|@everyone/);
  f.comments.push({ id: 103, user: { login: "github-actions[bot]" }, body });
  await f.act();
  assert.equal(f.posted.length, 1);
  assert.equal(f.merges.length, 0);
});

test("without evidence, rejection reports uncertainty instead of inventing a failure", async () => {
  const f = fixture(reject);
  f.runs.length = 0;
  await f.act();
  assert.match(f.posted[0].body, /아직 확인되지 않았습니다/);
  assert.equal(f.merges.length, 0);
});

test("approval requires a matching event base and complete Android steps", async () => {
  const moved = fixture();
  moved.context.sha = other;
  await assert.rejects(moved.act);
  const partial = fixture();
  partial.job.steps[1].conclusion = "success";
  await assert.rejects(partial.act);
  assert.equal(partial.merges.length + moved.merges.length, 0);
  const complete = fixture();
  for (const step of complete.job.steps) step.conclusion = "success";
  assert.equal(await complete.act(), "병합 완료");
});

test("when the QA API is unavailable, rejection can still record the owner's reason", async () => {
  for (const body of [pass, reject + " 버튼 누락"]) {
    const f = fixture(body);
    f.api.actions.listWorkflowRuns = async () => {
      throw new Error("unavailable");
    };
    if (body === pass) await assert.rejects(f.act);
    else {
      await f.act();
      assert.match(f.posted[0].body, /버튼 누락/);
    }
    assert.equal(f.merges.length, 0);
  }
});
