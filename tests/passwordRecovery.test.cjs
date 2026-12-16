const assert = require("node:assert/strict");
const test = require("node:test");
const sdk = require("@supabase/supabase-js");
const { hooks, modules } = require("./annualReportHelpers.cjs");

const email = "member@example.test";
const token = "01234567";
const password = "Password42";
const link = { tokenHash: "mock-recovery-hash" };
const apiUrl = "https://auth.example.test";
const publicKey = "test-public-key";

function setup(t, responses = {}) {
  const harness = hooks();
  t.after(() => harness.unmount());
  const calls = [];
  const completions = [];
  const user = { id: "test-user", email };
  const session = {
    user,
    access_token: "test-access",
    refresh_token: "test-refresh",
    expires_in: 3600,
    token_type: "bearer",
  };
  const results = { recover: {}, verify: session, user, logout: {} };
  const fetch = async (input, init) => {
    const url = new URL(input);
    const endpoint = url.pathname.split("/").at(-1);
    calls.push({ endpoint, url, body: init.body && JSON.parse(init.body), method: init.method });
    const next = responses[endpoint]?.shift();
    return Response.json(next?.error || results[endpoint], {
      status: next?.status || 200,
      headers: { "X-Supabase-Api-Version": "2024-01-01" },
    });
  };
  const supabase = sdk.createClient(apiUrl, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch },
  });
  const load = modules(
    {
      react: harness.react,
      "email-validator": require("email-validator"),
      "@supabase/supabase-js": sdk,
      "src/lib/supabase.ts": { supabase, supabaseUrl: apiUrl, supabasePublishableKey: publicKey },
      "src/lib/supabaseFetch.ts": { supabaseFetchWithClockSkewRetry: fetch },
    },
    { setInterval, clearInterval },
  );
  const { usePasswordReset } = load("src/hooks/usePasswordReset.ts");
  const { EmailAuthCopy } = load("src/constants/emailAuth.ts");
  const options = {
    initialEmail: " Member@Example.test ",
    link: null,
    onComplete: async (account) => {
      completions.push(account);
    },
  };
  function render() {
    const state = harness.render(() => usePasswordReset(options));
    state.captchaRef.current = { requestToken: async () => "test-captcha" };
    return state;
  }
  return {
    calls,
    options,
    completions,
    render,
    supabase,
    copy: EmailAuthCopy.passwordReset,
    load,
    harness,
  };
}

const expired = { status: 403, error: { code: "otp_expired", message: "secret error details" } };
const offline = { status: 503, error: { message: "unavailable" } };
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("recovery uses the existing SDK endpoints and never signs the ledger in", async (t) => {
  const { calls, render, supabase, completions, load } = setup(t);
  assert.equal(render().step, "request");
  const form = render();
  await Promise.all([form.send(), form.send()]);
  assert.equal(render().step, "code");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.email, email);
  assert.equal(calls[0].body.gotrue_meta_security.captcha_token, "test-captcha");
  assert.equal(
    calls[0].url.searchParams.get("redirect_to"),
    load("src/constants/appLinks.ts").AppLinks.passwordResetUrl,
  );
  assert.ok(render().remaining > 0);
  await render().send();
  assert.equal(calls.length, 1);
  render().changeToken(token);
  await render().verifyCode();
  assert.equal(render().step, "password");
  assert.equal(render().token, "");
  assert.equal(calls[1].body.type, "recovery");
  assert.equal(calls[1].body.email, email);
  assert.equal(calls[1].body.token, token);
  assert.equal((await supabase.auth.getSession()).data.session, null);
  await render().update("short");
  assert.equal(calls.length, 2);
  await render().update(password);
  assert.deepEqual(completions, [email]);
  assert.deepEqual(
    calls.map((c) => c.endpoint),
    ["recover", "verify", "user", "logout"],
  );
  assert.equal(calls[2].method, "PUT");
  assert.equal(calls[2].body.password, password);
  assert.equal(calls[3].url.searchParams.get("scope"), "global");
});

test("a mail link from the code screen verifies once and retries only the failed password update", async (t) => {
  const { calls, render, options, completions } = setup(t, { user: [offline] });
  await render().send();
  render().changeToken("012");
  assert.equal(render().token, "012");
  options.link = link;
  render();
  await settle();
  assert.equal(render().step, "password");
  assert.equal(calls[1].body.token_hash, link.tokenHash);
  assert.equal(calls[1].body.type, "recovery");
  assert.equal(calls[1].body.email, undefined);
  await render().update(password);
  assert.equal(render().status.retry, "update");
  assert.equal(render().step, "password");
  await render().update(password);
  assert.deepEqual(completions, [email]);
  assert.deepEqual(
    calls.map((c) => c.endpoint),
    ["recover", "verify", "user", "user", "logout"],
  );
});

test("an expired or already-used link allows a new request, never an update", async (t) => {
  const { render, options, calls, copy } = setup(t, { verify: [expired] });
  options.link = link;
  render();
  await settle();
  assert.equal(render().step, "request");
  assert.equal(render().status.message, copy.expired);
  await render().update(password);
  assert.deepEqual(
    calls.map((c) => c.endpoint),
    ["verify"],
  );
  await render().send();
  assert.equal(render().step, "code");
});

test("malformed email, address-specific errors, invalid code and a retryable outage", async (t) => {
  const refused = {
    status: 400,
    error: { code: "user_not_found", message: "private backend message" },
  };
  const { render, calls, copy } = setup(t, {
    recover: [offline, refused],
    verify: [expired, offline],
  });
  render().changeEmail("invalid@");
  await render().send();
  assert.equal(render().status.message, copy.invalidEmail);
  assert.equal(calls.length, 0);
  render().changeEmail(email);
  await render().send();
  assert.equal(render().status.retry, "send");
  await render().send();
  assert.equal(render().step, "code");
  assert.equal(render().status, null);
  render().changeToken(token);
  await render().verifyCode();
  assert.equal(render().status.message, copy.invalidCode);
  assert.equal(render().step, "code");
  await render().verifyCode();
  assert.equal(render().status.retry, "code");
  assert.equal(render().token, token);
  await render().verifyCode();
  assert.equal(render().step, "password");
});

test("link verification retries after an outage and cancellation revokes only that session", async (t) => {
  const { render, options, harness, calls } = setup(t, { verify: [offline] });
  options.link = link;
  render();
  await settle();
  assert.equal(render().status.retry, "link");
  await render().retryLink();
  assert.equal(render().step, "password");
  harness.unmount();
  await settle();
  assert.equal(calls.at(-1).endpoint, "logout");
  assert.equal(calls.at(-1).url.searchParams.get("scope"), "local");
});

test("throttling survives returning to the request form and expires using elapsed time", async (t) => {
  const limited = { status: 429, error: { code: "over_request_rate_limit", message: "wait" } };
  const { render, calls, copy, load } = setup(t, { recover: [limited] });
  await render().send();
  assert.equal(render().status.message, copy.rateLimited);
  assert.ok(render().remaining > 0);
  render().editEmail();
  await render().send();
  assert.equal(calls.length, 1);
  const { EmailOtpTiming } = load("src/constants/emailOtp.ts");
  const later = Date.now() + EmailOtpTiming.recoveryResendCooldownMs;
  t.mock.method(Date, "now", () => later);
  await render().send();
  assert.equal(calls.length, 2);
  assert.equal(render().step, "code");
});

test("a failed sign-out after the change is retried without changing the password twice", async (t) => {
  const { render, calls, options, copy } = setup(t);
  options.link = link;
  let attempts = 0;
  options.onComplete = async () => {
    if (++attempts === 1) throw new Error("offline");
  };
  render();
  await settle();
  await render().update(password);
  assert.equal(render().step, "complete");
  assert.equal(render().status.message, copy.signOutError);
  await render().retryFinish();
  assert.equal(attempts, 2);
  assert.equal(calls.filter((call) => call.endpoint === "user").length, 1);
});

test("a link received after code verification does not replace a verified session", async (t) => {
  const { calls, options, render } = setup(t);
  await render().send();
  render().changeToken(token);
  await render().verifyCode();
  options.link = link;
  render();
  await settle();
  assert.equal(render().step, "password");
  assert.equal(calls.filter((call) => call.endpoint === "verify").length, 1);
});

test("an expired verified session is discarded before a fresh recovery request", async (t) => {
  const { render, calls, options, copy, completions } = setup(t, {
    user: [{ status: 401, error: { code: "session_expired", message: "expired" } }],
  });
  options.link = link;
  render();
  await settle();
  await render().update(password);
  await settle();
  assert.equal(render().step, "request");
  assert.equal(render().status.message, copy.expiredSession);
  assert.equal(calls.at(-1).endpoint, "logout");
  assert.equal(calls.at(-1).url.searchParams.get("scope"), "local");
  assert.deepEqual(completions, []);
});
