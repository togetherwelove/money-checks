const { join, resolve } = require("node:path");
const { homedir } = require("node:os");
const device = require("./device.json");

const project = resolve(__dirname, "../..");
const home = join(homedir(), "AppData", "Local", "MoneyChecksQA");
const sdk = process.env.ANDROID_HOME || join(homedir(), "AppData", "Local", "Android", "Sdk");
const logs = join(project, ".codex-logs", "qa");
const serial = "emulator-" + device.port;
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const minute = 60_000;
const limits = {
  command: 30_000,
  install: 3 * minute,
  boot: 5 * minute,
  bootPoll: 2_000,
  flow: 4 * minute,
  checks: 10 * minute,
  build: 45 * minute,
  buffer: 16 * 1024 * 1024,
  history: 12,
};
const paths = {
  project,
  home,
  logs,
  baseline: join(logs, "baseline.json"),
  avd: join(home, "avd"),
  apk: join(home, "app-qa.apk"),
  stamp: join(home, "installed.json"),
  adb: join(sdk, "platform-tools", "adb.exe"),
  aapt: join(sdk, "build-tools", "37.0.0", "aapt.exe"),
  emulator: join(sdk, "emulator", "emulator.exe"),
  maestro: join(home, "tools", device.maestroVersion, "maestro", "lib", "*"),
  java: process.env.JAVA_HOME ? join(process.env.JAVA_HOME, "bin", "java.exe") : "java.exe",
};
const emulatorOptions = [
  "-avd",
  device.name,
  "-port",
  String(device.port),
  "-no-window",
  "-no-audio",
  "-no-boot-anim",
  "-no-snapshot",
  "-gpu",
  "swiftshader",
  "-cores",
  "2",
  "-memory",
  "3072",
  "-no-metrics",
  "-timezone",
  timeZone,
];
module.exports = { device, serial, paths, limits, emulatorOptions, timeZone };
