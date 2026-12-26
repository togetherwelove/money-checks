import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const { build } = JSON.parse(readFileSync(new URL("eas.json", root), "utf8"));
const [profileName, platform, message, ...extra] = process.argv.slice(2);
const profile = build[profileName];
const targets = { preview: ["all"], production: ["ios", "android"] };
if (
  !targets[profileName]?.includes(platform) ||
  !profile?.channel ||
  !profile.environment ||
  extra.length ||
  !process.env.npm_execpath
) {
  throw new Error("pnpm의 update 스크립트로 실행하세요. 배포 설명은 한 문장으로 전달해 주세요.");
}

// EAS Update reads the server environment, but does not inherit the build profile's env.
const env = {
  ...process.env,
  ...build.base.env,
  ...profile.env,
  ...profile[platform]?.env,
};
const result = spawnSync(
  process.execPath,
  [
    process.env.npm_execpath,
    "dlx",
    "eas-cli",
    "update",
    "--channel",
    profile.channel,
    "--environment",
    profile.environment,
    "--platform",
    platform,
    ...(message ? ["--message", message] : []),
  ],
  { cwd: fileURLToPath(root), env, stdio: "inherit" },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
