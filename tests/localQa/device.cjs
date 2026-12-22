const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const { paths, device, serial, limits, emulatorOptions, timeZone } = require("./settings.cjs");
const { command } = require("./checks.cjs");

function adb(...args) {
  const install = args[0] === "install";
  const result = command(paths.adb, ["-s", serial, ...args], {
    timeout: install ? limits.install : limits.command,
  });
  if (!result.ok) {
    const action = args.slice(0, 2).join(" ");
    throw new Error("ADB " + action + " · " + (result.log || "응답 없음"));
  }
  return result.log;
}

function verifyDevice(name, api) {
  if (name !== device.name || api !== String(device.androidApi)) {
    throw new Error("지정한 QA 가상 기기가 아닙니다. 기기를 변경하지 않았습니다.");
  }
}

function identify() {
  verifyDevice(
    adb("shell", "getprop", "ro.boot.qemu.avd_name"),
    adb("shell", "getprop", "ro.build.version.sdk"),
  );
}

async function boot() {
  const connected = command(paths.adb, ["devices"]);
  if (!connected.ok) throw new Error(connected.log);
  if (connected.log.split(/\r?\n/).some((line) => line.startsWith(serial + "\t"))) return;
  const child = spawn(paths.emulator, emulatorOptions, {
    env: { ...process.env, ANDROID_AVD_HOME: paths.avd },
    windowsHide: true,
    stdio: "ignore",
  });
  let failure;
  child.once("error", (cause) => {
    failure = cause;
  });
  child.unref();
  const deadline = Date.now() + limits.boot;
  while (Date.now() < deadline) {
    if (failure) throw failure;
    if (child.exitCode !== null) throw new Error("가상 기기 부팅 실패");
    await delay(limits.bootPoll);
    const check = command(paths.adb, ["-s", serial, "shell", "getprop", "sys.boot_completed"]);
    if (check.ok && check.log === "1") return child;
  }
  child.kill();
  throw new Error("가상 기기 부팅 시간 초과");
}

async function withDevice(apkHash, run) {
  const started = await boot();
  let verified = false;
  let originalScale;
  try {
    identify();
    verified = true;
    adb("shell", "cmd", "connectivity", "airplane-mode", "enable");
    adb("shell", "svc", "wifi", "disable");
    if (adb("shell", "getprop", "persist.sys.timezone") !== timeZone) {
      adb("shell", "cmd", "alarm", "set-timezone", timeZone);
      if (adb("shell", "getprop", "persist.sys.timezone") !== timeZone) {
        throw new Error("가상 기기와 PC의 시간대가 다릅니다.");
      }
    }
    if (
      ["airplane_mode_on", "wifi_on"]
        .map((key) => adb("shell", "settings", "get", "global", key))
        .join() !== "1,0"
    ) {
      throw new Error("가상 기기 오프라인 상태를 확인할 수 없습니다.");
    }
    const installed = adb("shell", "pm", "list", "packages", device.package);
    if (
      !installed.split(/\r?\n/).includes("package:" + device.package) ||
      installedHash() !== apkHash
    ) {
      const result = adb("install", "-r", "--no-streaming", paths.apk);
      if (!result.includes("Success") || installedHash() !== apkHash)
        throw new Error("QA APK 설치 검증 실패");
    }
    if (
      adb("shell", "dumpsys", "package", device.package).includes("android.permission.INTERNET")
    ) {
      throw new Error("인터넷 권한이 있는 APK는 실행할 수 없습니다.");
    }
    originalScale = adb("shell", "settings", "get", "system", "font_scale");
    adb("shell", "input", "keyevent", "KEYCODE_WAKEUP");
    adb("shell", "wm", "dismiss-keyguard");
    await run();
  } finally {
    try {
      if (verified) {
        identify();
        if (originalScale && /^\d+(\.\d+)?$/.test(originalScale)) setScale(originalScale);
        if (originalScale === "null") adb("shell", "settings", "delete", "system", "font_scale");
        adb("shell", "am", "force-stop", device.package);
      }
    } finally {
      if (started && verified) {
        identify();
        adb("emu", "kill");
      }
    }
  }
}

function installedHash() {
  const file = adb("shell", "pm", "path", device.package)
    .split(/\r?\n/)[0]
    .replace(/^package:/, "");
  if (!file.startsWith("/data/app/") || !file.endsWith("/base.apk"))
    throw new Error("알 수 없는 APK 경로");
  return adb("shell", "sha256sum", file).split(/\s/)[0];
}

function setScale(scale) {
  adb("shell", "settings", "put", "system", "font_scale", scale);
  if (Number(adb("shell", "settings", "get", "system", "font_scale")) !== Number(scale)) {
    throw new Error("가상 기기 글자 크기를 확인할 수 없습니다.");
  }
}

module.exports = { verifyDevice, withDevice, setScale, identify };
