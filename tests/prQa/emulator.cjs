const { execFileSync, spawnSync } = require("node:child_process");
const { copyFileSync, mkdirSync, mkdtempSync } = require("node:fs");
const { join } = require("node:path");
const { apk, build } = require("./build.cjs");
const { extractBase } = require("./checks.cjs");
const { screenResult, reportScreen } = require("./screenResult.cjs");
const { limits, scenarios } = require("./settings.cjs");
const { publish } = require("./report.cjs");
const device = require("./device.json");

const flowTimeout = 4 * limits.command;
function runFlow({ id, size, path, serial, classpath, java = "java" }) {
  const folder = join(path, id + "-" + size);
  mkdirSync(folder, { recursive: true });
  const junit = join(folder, "result.xml");
  const result = spawnSync(
    java,
    [
      "-Dfile.encoding=UTF-8",
      "-classpath",
      classpath,
      "maestro.cli.AppKt",
      "--device",
      serial,
      "test",
      "--no-ansi",
      "--format",
      "JUNIT",
      "--output",
      junit,
      "--debug-output",
      folder,
      "--flatten-debug-output",
      "--test-output-dir",
      folder,
      "-e",
      "QA_APP=" + device.package,
      "-e",
      "QA_SCREEN=" + device.screen[id],
      join(__dirname, "flows", id + ".yaml"),
    ],
    {
      env: { ...process.env, MAESTRO_CLI_NO_ANALYTICS: "1" },
      encoding: "utf8",
      windowsHide: true,
      timeout: flowTimeout,
      maxBuffer: limits.buffer,
    },
  );
  return screenResult(id, size, folder, result);
}

function run() {
  const { RUNNER_TEMP, RUNNER_ENVIRONMENT, EMULATOR_PORT, QA_SCREENS } = process.env;
  const ids = QA_SCREENS?.split(",");
  if (
    RUNNER_ENVIRONMENT !== "github-hosted" ||
    !/^\d+$/.test(EMULATOR_PORT) ||
    !ids?.every((id) => Object.hasOwn(scenarios, id))
  )
    throw new Error("QA 환경을 확인하세요.");
  const serial = "emulator-" + EMULATOR_PORT;
  const adb = (...args) =>
    execFileSync("adb", ["-s", serial, ...args], {
      encoding: "utf8",
      timeout: limits.command,
    }).trim();
  const shell = (...args) => adb("shell", ...args);
  if (shell("getprop", "ro.boot.qemu.avd_name") !== device.emulator)
    throw new Error("QA 가상 기기 불일치");
  shell("cmd", "connectivity", "airplane-mode", "enable");
  shell("svc", "wifi", "disable");
  if (
    shell("settings", "get", "global", "airplane_mode_on") !== "1" ||
    shell("settings", "get", "global", "wifi_on") !== "0"
  )
    throw new Error("오프라인 상태 확인 실패");
  function install(file) {
    if (!adb("install", "-r", "--no-streaming", file).includes("Success"))
      throw new Error("QA 앱 설치 실패");
    const manifest = shell("dumpsys", "package", device.package);
    if (!manifest.includes(device.package) || manifest.includes("android.permission.INTERNET")) {
      throw new Error("오프라인 전용 앱이 아닙니다.");
    }
  }
  install(apk);
  publish("### Android 가상 기기");
  const path = join(RUNNER_TEMP, "qa-screens");
  const classpath = join(RUNNER_TEMP, "maestro", "lib", "*");
  const failures = [];
  function setScale(scale) {
    shell("settings", "put", "system", "font_scale", scale);
    if (Number(shell("settings", "get", "system", "font_scale")) !== Number(scale))
      throw new Error("글자 크기 불일치");
  }
  for (const [size, scale] of Object.entries(device.fontScale)) {
    setScale(scale);
    for (const id of ids) {
      const outcome = runFlow({ id, size, path, serial, classpath });
      if (outcome.key) failures.push(outcome);
      else if (!reportScreen(outcome)) process.exitCode = 1;
    }
  }
  if (!failures.length) return;
  const base = mkdtempSync(join(RUNNER_TEMP, "qa-base-"));
  try {
    extractBase(base, process.env.QA_BASE, true);
    const support = join(base, "tests/prQa");
    mkdirSync(support, { recursive: true });
    for (const file of ["device.json", "entry.tsx"]) {
      copyFileSync(join(__dirname, file), join(support, file));
    }
    build(base);
    install(join(base, apk));
  } catch (error) {
    for (const outcome of failures)
      reportScreen({ ...outcome, status: "blocked", detail: "기준 APK 비교 실패" });
    throw error;
  }
  for (const outcome of failures) {
    const { id, size } = outcome;
    setScale(device.fontScale[size]);
    const previous = runFlow({ id, size, path: join(base, "results"), serial, classpath });
    if (!reportScreen(outcome, previous)) process.exitCode = 1;
  }
}
if (require.main === module) run();
module.exports = { runFlow };
