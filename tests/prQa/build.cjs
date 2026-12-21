const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { configureCopy, isolatedEnvironment } = require("./buildConfig.cjs");
const { root } = require("./settings.cjs");
const device = require("./device.json");

const apk = "android/app/build/outputs/apk/release/app-release.apk";
const prebuild = [
  "node_modules/expo/bin/cli",
  "prebuild",
  "--platform",
  "android",
  "--no-install",
  "--template",
  "./node_modules/expo/template.tgz",
];
const gradle = [
  ":app:assembleRelease",
  "--no-daemon",
  "--max-workers=2",
  "--console=plain",
  "-PreactNativeArchitectures=x86_64",
  "-Pandroid.enableMinifyInReleaseBuilds=false",
  "-Pandroid.enableShrinkResourcesInReleaseBuilds=false",
  "-Pandroid.enablePngCrunchInReleaseBuilds=false",
  "-Dorg.gradle.jvmargs=-Xmx3584m -XX:MaxMetaspaceSize=1024m -Dfile.encoding=UTF-8",
];

function validateManifest(text) {
  const appId = text.match(/^package: name='([^']+)'/m)?.[1];
  if (appId !== device.package || text.includes("android.permission.INTERNET")) {
    throw new Error("QA 앱 식별자 또는 인터넷 권한을 확인하세요.");
  }
}

function build(app = root) {
  if (
    process.env.RUNNER_ENVIRONMENT !== "github-hosted" ||
    process.env.GITHUB_EVENT_NAME !== "pull_request" ||
    process.env.GITHUB_WORKSPACE !== root
  ) {
    throw new Error("일회용 GitHub PR 작업에서만 QA 빌드를 실행합니다.");
  }
  const options = { cwd: app, env: isolatedEnvironment(), stdio: "inherit" };
  configureCopy(app);
  execFileSync(process.execPath, prebuild, options);
  const native = join(app, "android");
  const settings = readFileSync(join(native, "app/build.gradle"), "utf8");
  if (!settings.includes("applicationId '" + device.package + "'"))
    throw new Error("QA 식별자 누락");
  execFileSync("./gradlew", gradle, { ...options, cwd: native });
  const aapt = join(process.env.ANDROID_HOME, "build-tools", device.buildTools, "aapt");
  validateManifest(execFileSync(aapt, ["dump", "badging", join(app, apk)], { encoding: "utf8" }));
}
if (require.main === module) build();
module.exports = { apk, gradle, prebuild, validateManifest, build };
