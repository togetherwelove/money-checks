const { copyFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { device, paths } = require("./settings.cjs");
const { fileHash, fingerprint } = require("./source.cjs");
const { command } = require("./checks.cjs");

function checkManifest(text) {
  const appId = text.match(/^package: name='([^']+)'/m)?.[1];
  if (appId !== device.package || text.includes("android.permission.INTERNET")) {
    throw new Error("식별자가 다르거나 인터넷 권한이 있는 APK는 사용할 수 없습니다.");
  }
}

function publishLocalPackage(app, source) {
  const file = join(app, "android/app/build/outputs/apk/release/app-release.apk");
  const result = command(paths.aapt, ["dump", "badging", file]);
  if (!result.ok) throw new Error(result.log);
  checkManifest(result.log);
  if (source !== fingerprint()) throw new Error("패키지 준비 중 원본 소스가 변경됐습니다.");
  const stamp = { source, apk: fileHash(file), builtAt: new Date().toISOString() };
  mkdirSync(paths.home, { recursive: true });
  copyFileSync(file, paths.apk + ".new");
  renameSync(paths.apk + ".new", paths.apk);
  writeFileSync(paths.stamp + ".new", JSON.stringify(stamp));
  renameSync(paths.stamp + ".new", paths.stamp);
  if (JSON.parse(readFileSync(paths.stamp, "utf8")).apk !== fileHash(paths.apk)) {
    throw new Error("QA 패키지 저장 실패");
  }
  return stamp;
}

module.exports = { checkManifest, publishLocalPackage };
