const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");
const { androidAppLinks } = require("../password-reset-web/scripts/asset-links.cjs");
const recovery = require("../password-recovery.json");
const { authEmailSettings } = require("../supabase/templates/authEmails.cjs");

const webUrl = `https://${recovery.host}${recovery.path}`;
const fragment = "#type=recovery&token_hash=mock-token";
const read = (file) =>
  new TextDecoder("utf-8", { fatal: true }).decode(
    fs.readFileSync(path.resolve(__dirname, "..", file)),
  );

function linking(harness, Linking = {}) {
  const load = modules(
    { react: harness.react, "react-native": { Linking } },
    { URL, URLSearchParams },
  );
  return load("src/hooks/usePasswordRecoveryRedirect.ts");
}

test("local and hosted mail deliver the same app link without a sign-up code", () => {
  const policy = read("supabase/config.toml");
  const { AuthRequirements } = modules()("src/constants/authRequirements.ts");
  const mail = read("supabase/templates/recovery.html");
  assert.ok(policy.includes("[auth.email.template.recovery]"));
  assert.ok(policy.includes('content_path = "./supabase/templates/recovery.html"'));
  assert.ok(policy.includes(webUrl));
  assert.ok(policy.includes(`otp_length = ${AuthRequirements.emailOtpLength}`));
  assert.ok(policy.includes(`otp_expiry = ${AuthRequirements.emailOtpExpirationMinutes * 60}`));
  const settings = authEmailSettings();
  assert.equal(mail.trim().replaceAll("\r\n", "\n"), settings.mailer_templates_recovery_content);
  assert.ok(policy.includes(`subject = "${settings.mailer_subjects_recovery}"`));
  assert.doesNotMatch(mail, /{{ \.Token }}|{{ \.ConfirmationURL }}/);
  const href = mail
    .match(/href="([^"]+)"/)[1]
    .replace("&amp;", "&")
    .replace("{{ .TokenHash }}", "mock-token");
  assert.equal(href, webUrl + fragment);
  assert.equal(linking(hooks()).parsePasswordRecoveryLink(href).tokenHash, "mock-token");

  const apple = JSON.parse(
    read("password-reset-web/public/.well-known/apple-app-site-association"),
  );
  const [app] = apple.applinks.details;
  assert.ok(app.appID.endsWith(`.${recovery.applicationId}`));
  assert.deepEqual(app.paths, [recovery.path]);
  const fingerprint = Array(32).fill("ab").join(":");
  const [android] = androidAppLinks(fingerprint);
  assert.equal(android.target.package_name, recovery.applicationId);
  assert.deepEqual(android.target.sha256_cert_fingerprints, [fingerprint.toUpperCase()]);
  assert.throws(() => androidAppLinks("unsigned"));
});

test("only exact recovery routes and unambiguous recovery proofs are accepted", () => {
  const { parsePasswordRecoveryLink: parse } = linking(hooks());
  assert.equal(parse(`${recovery.scheme}://password-reset${fragment}`).tokenHash, "mock-token");
  for (const route of [
    "not a link",
    "moneychecks://auth-callback",
    "moneychecks-dev://password-reset",
    webUrl + "/extra",
    webUrl.replace("https:", "http:"),
    webUrl.replace("://", "://other@"),
    webUrl.replace(recovery.host, recovery.host + ".example.test"),
    webUrl.replace(recovery.host, recovery.host + ":4430"),
  ])
    assert.equal(parse(route + fragment), null, route);
  for (const bad of [
    "",
    "#error_code=otp_expired",
    fragment + "&token_hash=second",
    fragment + "&type=signup",
    fragment + "&access_token=other",
    "?type=signup" + fragment,
    "#type=signup&token_hash=mock",
    "#type=recovery&access_token=a&refresh_token=b",
  ])
    assert.equal(parse(webUrl + bad).tokenHash, null, bad);
});

test("the initial URL alone opens password recovery on a cold launch", async () => {
  const harness = hooks();
  const { usePasswordRecoveryRedirect } = linking(harness, {
    getInitialURL: async () => webUrl + fragment,
    addEventListener: () => ({ remove() {} }),
  });
  harness.render(usePasswordRecoveryRedirect);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(harness.render(usePasswordRecoveryRedirect).start.link.tokenHash, "mock-token");
  harness.unmount();
});

test("cold launch and live events do not race or replay the same link", async () => {
  const harness = hooks();
  let onUrl;
  let removed = false;
  const initial = Promise.withResolvers();
  const { usePasswordRecoveryRedirect } = linking(harness, {
    getInitialURL: () => initial.promise,
    addEventListener: (_, handler) => {
      onUrl = handler;
      return {
        remove() {
          removed = true;
        },
      };
    },
  });
  const render = () => harness.render(usePasswordRecoveryRedirect);
  assert.equal(render().start, null);
  onUrl({ url: webUrl + fragment });
  const current = render().start;
  onUrl({ url: webUrl + fragment });
  initial.resolve(webUrl + fragment + "-stale");
  await initial.promise;
  assert.equal(render().start, current);
  assert.equal(current.link.tokenHash, "mock-token");
  render().close();
  assert.equal(render().start, null);
  harness.unmount();
  assert.ok(removed);
});

test("without an installed app a preview consumes nothing, and an update retry reuses verification", async () => {
  const events = [];
  const auth = {
    async verifyOtp(payload) {
      events.push("verify");
      assert.equal(payload.type, "recovery");
      assert.equal(payload.token_hash, "mock-token");
      return { data: { session: { access_token: "temporary" } } };
    },
    async updateUser() {
      events.push("update");
      return events.length === 3 ? { error: { status: 503 } } : {};
    },
    async signOut() {
      events.push("logout");
    },
  };
  const load = modules(
    {
      "@supabase/supabase-js": {
        createClient(_, __, options) {
          assert.equal(options.auth.persistSession, false);
          assert.equal(options.auth.detectSessionInUrl, false);
          return { auth };
        },
      },
    },
    {
      URL,
      URLSearchParams,
      process: {
        env: {
          EXPO_PUBLIC_SUPABASE_URL: "https://example.test",
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-key",
        },
      },
      window: {
        location: { href: webUrl + fragment },
        history: {
          replaceState(_, __, url) {
            events.push(url);
          },
        },
      },
    },
  );
  const page = load("password-reset-web/src/lib/supabase.ts");
  assert.ok(page.hasRecoveryProof());
  assert.deepEqual(events, [recovery.path]);
  await assert.rejects(page.updateRecoveryPassword("Password42"));
  await page.updateRecoveryPassword("Password42");
  assert.deepEqual(events, [recovery.path, "verify", "update", "update", "logout"]);
  assert.equal(page.hasRecoveryProof(), false);
});
