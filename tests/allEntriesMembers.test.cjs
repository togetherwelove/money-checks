const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

function setup() {
  const state = hooks();
  const requests = [],
    errors = [];
  const load = modules({
    react: state.react,
    "src/lib/logAppError.ts": { logAppError: (_, error) => errors.push(error) },
    "src/lib/performanceTrace.ts": { createPerformanceTrace: () => () => {} },
    "src/lib/supabase.ts": {
      supabase: {
        rpc(name, { target_book_id: bookId }) {
          assert.equal(name, "get_ledger_book_members");
          return {
            abortSignal(signal) {
              this.signal = signal;
              return this;
            },
            returns() {
              return new Promise((resolve) =>
                requests.push({ bookId, signal: this.signal, resolve }),
              );
            },
          };
        },
      },
    },
  });
  const { useAllEntriesMembers } = load("src/hooks/useAllEntriesMembers.ts");
  const props = { bookId: "first", visible: false, selectedKeys: [] };
  return {
    props,
    requests,
    errors,
    render: () =>
      state.render(() =>
        useAllEntriesMembers(
          props.bookId,
          "self",
          props.visible,
          props.report,
          props.selectedKeys,
          props.preloaded,
        ),
      ),
    unmount: state.unmount,
  };
}
const profile = (user_id, display_name) => ({ user_id, display_name, role: "editor" });
const settle = () => new Promise(setImmediate);

test("opening filters loads current members, preserves historical selections and deduplicates report members by ID", async () => {
  const ui = setup();
  ui.props.report = [
    { key: "id:gone", label: "이전 구성원" },
    { key: "id:self", label: "옛 이름" },
  ];
  ui.props.selectedKeys = ["id:gone", "id:self"];
  assert.equal(ui.render().members.length, 2);
  assert.equal(ui.requests.length, 0);
  ui.props.visible = true;
  assert.equal(ui.render().status, "loading");
  ui.requests[0].resolve({ data: [profile("self", "가족"), profile("other", "가족")] });
  await settle();
  const ready = ui.render();
  assert.equal(ready.status, "ready");
  assert.deepEqual(
    Array.from(ready.members, (m) => [m.key, m.label]),
    [
      ["id:gone", "이전 구성원"],
      ["id:self", "가족 (본인)"],
      ["id:other", "가족"],
    ],
  );
  ui.props.visible = false;
  ui.props.selectedKeys = ["id:other"];
  ui.render();
  ui.props.visible = true;
  assert.ok(ui.render().members.some((member) => member.key === "id:other"));
  const failure = Error("offline");
  ui.requests[1].resolve({ error: failure });
  await settle();
  const failed = ui.render();
  assert.equal(failed.status, "failed");
  assert.ok(failed.members.some((member) => member.key === "id:other"));
  assert.deepEqual(ui.errors, [failure]);
  failed.retry();
  assert.equal(ui.render().status, "loading");
  ui.requests[2].resolve({ data: [profile("self", "현재 이름")] });
  await settle();
  const updated = ui.render();
  assert.equal(updated.status, "ready");
  assert.equal(
    updated.members.find((member) => member.key === "id:self").label,
    "현재 이름 (본인)",
  );
  assert.ok(updated.members.some((member) => member.key === "id:other"));
  ui.unmount();
});

test("shared books reuse the active roster, pin self first and preserve multi-select or former-member chips", () => {
  const ui = setup();
  ui.props.preloaded = [{ userId: "self", displayName: "가족" }];
  assert.equal(ui.render().shortcuts, undefined);
  ui.props.preloaded = [
    { userId: "other", displayName: "가족" },
    { userId: "self", displayName: "가족" },
  ];
  assert.deepEqual(
    Array.from(ui.render().shortcuts, ({ key, label }) => [key, label]),
    [
      ["id:self", "내 내역만"],
      ["id:other", "가족"],
    ],
  );
  ui.props.selectedKeys = ["id:other"];
  assert.equal(ui.render().shortcuts.length, 2);
  ui.props.selectedKeys = ["id:other", "id:self"];
  assert.equal(ui.render().shortcuts, undefined);
  ui.props.selectedKeys = ["name:탈퇴한 구성원"];
  assert.equal(ui.render().shortcuts, undefined);
  assert.equal(ui.requests.length, 0);
  ui.unmount();
});

test("a shortcut remains removable when the first full lookup fails or no longer returns the chosen member", async () => {
  const ui = setup();
  ui.props.preloaded = [
    { userId: "self", displayName: "나" },
    { userId: "other", displayName: "지민" },
  ];
  const selected = ui.render().shortcuts[1];
  ui.props.selectedKeys = [selected.key];
  ui.props.visible = true;
  const loading = ui.render();
  assert.ok(loading.members.some((member) => member.key === selected.key));
  ui.requests[0].resolve({ error: Error("offline") });
  await settle();
  const failed = ui.render();
  assert.equal(failed.status, "failed");
  assert.ok(failed.members.some((member) => member.key === selected.key));
  failed.retry();
  ui.render();
  ui.requests[1].resolve({ data: [profile("self", "나"), profile("new", "영수")] });
  await settle();
  const ready = ui.render();
  assert.equal(ready.shortcuts, undefined);
  assert.equal(ready.members.find((member) => member.key === selected.key)?.label, selected.label);
  ui.props.visible = false;
  ui.props.selectedKeys = [];
  assert.deepEqual(
    Array.from(ui.render().shortcuts, ({ key }) => key),
    ["id:self", "id:new"],
  );
  ui.unmount();
});

test("member queries cancel on close, book change and unmount, ignoring late success and failure", async () => {
  const ui = setup();
  ui.props.visible = true;
  ui.render();
  ui.props.visible = false;
  ui.render();
  assert.equal(ui.requests[0].signal.aborted, true);
  ui.props.visible = true;
  ui.render();
  ui.props.bookId = "second";
  ui.render();
  assert.equal(ui.requests[1].signal.aborted, true);
  assert.equal(ui.requests[2].bookId, "second");
  ui.requests[2].resolve({ data: [profile("new", "새 구성원")] });
  ui.requests[1].resolve({ data: [profile("old", "다른 장부")] });
  ui.requests[0].resolve({ error: Error("aborted") });
  await settle();
  assert.deepEqual(
    Array.from(ui.render().members, (m) => m.label),
    ["새 구성원"],
  );
  assert.deepEqual(ui.errors, []);
  ui.unmount();
  assert.equal(ui.requests[2].signal.aborted, true);
});
