const { createHash } = require("node:crypto");
const { globSync, readFileSync, statSync } = require("node:fs");
const { join } = require("node:path");
const { paths } = require("./settings.cjs");

const inputs = [
  "assets/**/*",
  "src/**/*",
  "patches/**/*",
  "app.config.ts",
  "app-brand.json",
  "babel.config.js",
  "package.json",
  "pnpm-lock.yaml",
  "password-recovery.json",
  "index.ts",
  "tsconfig.json",
  "maestro/memberFixtures.ts",
  "tests/localQa/entry.tsx",
  "tests/localQa/device.json",
];

function fingerprint(root = paths.project) {
  const hash = createHash("sha256");
  for (const name of globSync(inputs, { cwd: root }).sort()) {
    const file = join(root, name);
    if (statSync(file).isFile()) hash.update(name).update("\0").update(readFileSync(file));
  }
  return hash.digest("hex");
}

function fileHash(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function checkPackage(sourceHash) {
  const stamp = JSON.parse(readFileSync(paths.stamp, "utf8"));
  if (stamp.source !== sourceHash) {
    const error = new Error("QA APK가 현재 소스와 다릅니다.");
    error.code = "QA_STALE";
    throw error;
  }
  if (stamp.apk !== fileHash(paths.apk)) throw new Error("QA APK 무결성 검사 실패");
  return stamp;
}

module.exports = { inputs, fingerprint, fileHash, checkPackage };
