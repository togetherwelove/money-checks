const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");
const { build } = require("../eas.json");
const { scripts } = require("../package.json");

// Replace the child process before loading the entry point. Never publish in a test.
const inspect = `
  import child from "node:child_process";
  import { syncBuiltinESMExports } from "node:module";
  child.spawnSync = (command, args, { env }) => {
    const adKeys = Object.keys(env).filter(key => key.startsWith("EXPO_PUBLIC_ADMOB_ANDROID_"));
    console.log(JSON.stringify({
      args, variant: env.EXPO_PUBLIC_APP_VARIANT,
      ads: Object.fromEntries(adKeys.map(key => [key, env[key]]))
    }));
    return { status: 0 };
  };
  syncBuiltinESMExports();
  await import("./scripts/runExpoUpdate.mjs");
`;

function run(...args) {
  return spawnSync(process.execPath, ["--input-type=module", "-e", inspect, "test", ...args], {
    cwd: join(__dirname, ".."),
    env: { npm_execpath: "test-pnpm.cjs", SystemRoot: process.env.SystemRoot },
    encoding: "utf8",
  });
}

test("preview and production updates select the intended channel, environment and ad configuration", () => {
  const message = "고침 & 확인";
  for (const [script, profile, platform] of [
    ["update:preview", "preview", "all"],
    ["update:prod:ios", "production", "ios"],
    ["update:prod:android", "production", "android"],
  ]) {
    assert.ok(scripts[script].endsWith(`runExpoUpdate.mjs ${profile} ${platform}`));
    const outcome = run(profile, platform, message);
    assert.equal(outcome.status, 0, outcome.stderr);
    const { args, variant, ads } = JSON.parse(outcome.stdout);
    assert.deepEqual(args, [
      "test-pnpm.cjs",
      "dlx",
      "eas-cli",
      "update",
      "--channel",
      build[profile].channel,
      "--environment",
      build[profile].environment,
      "--platform",
      platform,
      "--message",
      message,
    ]);
    assert.equal(variant, build.base.env.EXPO_PUBLIC_APP_VARIANT);
    if (platform === "android") assert.deepEqual(ads, build.production.android.env);
    else
      assert.deepEqual(ads, {
        EXPO_PUBLIC_ADMOB_ANDROID_APP_ID: build.base.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID,
      });
  }
  assert.notEqual(run("production", "all").status, 0);
  assert.notEqual(run("preview", "all", "--channel", "production").status, 0);
});
