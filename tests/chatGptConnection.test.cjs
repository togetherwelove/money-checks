const assert = require("node:assert/strict");
const test = require("node:test");
const { createClient } = require("@supabase/supabase-js");
const { hooks, modules } = require("./annualReportHelpers.cjs");

const { ChatGptPlugin } = modules()("src/constants/chatGptConnection.ts");
const grant = { client: { id: ChatGptPlugin.clientId } };
const permission = {
  client_id: ChatGptPlugin.clientId,
  book_name: "우리 집",
  may_manage_entries: true,
  can_write: false,
  can_manage_entries: false,
  can_use_assets: false,
  can_use_members: false,
};

// Exercise the installed SDK's actual RPC filtering, OAuth grant endpoint and session handling.
function setup() {
  const calls = [];
  const data = { permissions: [permission], grants: [grant] };
  const session = JSON.stringify({
    access_token: "test-access",
    refresh_token: "test-refresh",
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: "test-user" },
  });
  const supabase = createClient("https://example.invalid", "test-key", {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "test",
      storage: {
        getItem: (key) => (key === "test" ? session : null),
        setItem() {},
        removeItem() {},
      },
    },
    global: {
      async fetch(input, init) {
        const url = new URL(input);
        calls.push([
          init.method,
          url.pathname,
          url.search,
          new Headers(init.headers).get("Authorization"),
        ]);
        const result =
          url.pathname === "/auth/v1/user/oauth/grants" ? data.grants : data.permissions;
        return result instanceof Response ? result : Response.json(result);
      },
    },
  });
  const load = modules({ "src/lib/supabase.ts": { supabase } });
  const { fetchChatGptConnection } = load("src/lib/chatGptConnection.ts");
  return { data, calls, read: () => fetchChatGptConnection(new AbortController().signal) };
}

test("only the current user's published ChatGPT client can show a connected book and its granted actions", async () => {
  const { data, calls, read } = setup();
  const connected = await read();
  assert.deepEqual(
    { ...connected },
    {
      status: "connected",
      bookName: "우리 집",
      canWrite: false,
      canManage: false,
      canUseAssets: false,
      canUseMembers: false,
    },
  );
  assert.deepEqual(calls.sort(), [
    ["GET", "/auth/v1/user/oauth/grants", "", "Bearer test-access"],
    [
      "POST",
      "/rest/v1/rpc/mcp_list_connection_details",
      `?client_id=eq.${ChatGptPlugin.clientId}`,
      "Bearer test-access",
    ],
  ]);
  for (const canWrite of [true, false]) {
    for (const canManage of [true, false]) {
      data.permissions = [
        {
          ...permission,
          can_write: canWrite,
          can_manage_entries: canManage,
          can_use_assets: !canWrite,
          can_use_members: !canManage,
        },
      ];
      assert.deepEqual(
        { ...(await read()) },
        { ...connected, canWrite, canManage, canUseAssets: !canWrite, canUseMembers: !canManage },
      );
    }
  }
});

test("a partial, inactive, revoked or unrelated connection never counts as connected", async () => {
  const { data, read } = setup();
  for (const [permissions, grants, expected] of [
    [[], [], "disconnected"],
    [[], [{ client: { id: "other" } }], "disconnected"],
    [[permission], [], "reconnect"],
    [[permission], [{ client: { id: "other" } }], "reconnect"],
    [[permission], [{ client: null }], "error"],
    [[], [grant], "reconnect"],
    [[{ ...permission, may_manage_entries: false }], [grant], "reconnect"],
    [[{ ...permission, client_id: "other" }], [grant], "error"],
    [[{ ...permission, can_write: "true" }], [grant], "error"],
    [[{ ...permission, can_use_assets: "true" }], [grant], "error"],
    [[{ ...permission, can_use_members: null }], [grant], "error"],
    [[{ ...permission, book_name: " " }], [grant], "error"],
    [[permission, permission], [grant], "error"],
    [[permission], Response.json({ message: "expired" }, { status: 401 }), "error"],
    [Response.json({ message: "forbidden" }, { status: 403 }), [], "error"],
  ]) {
    Object.assign(data, { permissions, grants });
    const result = await read();
    assert.deepEqual({ ...result }, { status: expected });
  }
});

test("only visible Plus settings check the server, refresh on return and discard late account responses", async () => {
  const harness = hooks();
  const pending = [];
  const listeners = new Set();
  const tick = () => new Promise(setImmediate);
  const load = modules({
    react: {
      ...harness.react,
      useReducer(reduce, initial) {
        const [state, update] = harness.react.useState(initial);
        return [state, () => update(reduce)];
      },
    },
    "react-native": {
      AppState: {
        addEventListener(event, listener) {
          assert.equal(event, "change");
          listeners.add(listener);
          return { remove: () => listeners.delete(listener) };
        },
      },
    },
    "src/lib/chatGptConnection.ts": {
      fetchChatGptConnection: (signal) =>
        new Promise((resolve, reject) => pending.push({ signal, resolve, reject })),
    },
  });
  const { useChatGptConnection } = load("src/hooks/useChatGptConnection.ts");
  const render = (screen = "account", plus = true, user = "first") =>
    harness.render(() => useChatGptConnection(user, plus, screen));
  try {
    render("calendar");
    render("subscription", false);
    assert.equal(render("account", false).connection.status, "free");
    await tick();
    assert.equal(pending.length, 0);
    assert.equal(listeners.size, 0);
    assert.equal(render("subscription").connection.status, "checking");
    await tick();
    pending[0].resolve({ status: "disconnected" });
    await tick();
    assert.equal(render("subscription").connection.status, "disconnected");
    assert.equal(render("chatgpt-connection").connection.status, "disconnected");
    assert.equal(pending.length, 1);
    assert.equal(listeners.size, 1);
    for (const listener of listeners) listener("active");
    assert.equal(render("chatgpt-connection").connection.status, "checking");
    await tick();
    pending[1].resolve({ status: "connected", bookName: "first book" });
    await tick();
    assert.equal(render().connection.bookName, "first book");
    render().refresh();
    render();
    await tick();
    const next = () => render("account", true, "second");
    assert.equal(next().connection.status, "checking");
    assert.equal(pending[2].signal.aborted, true);
    await tick();
    pending[3].reject(Error("offline"));
    await tick();
    pending[2].resolve({ status: "connected", bookName: "old book" });
    await tick();
    assert.equal(next().connection.status, "error");
    next().refresh();
    next();
    await tick();
    render("calendar");
    assert.ok(pending[4].signal.aborted);
    assert.equal(listeners.size, 0);
  } finally {
    harness.unmount();
  }
});
