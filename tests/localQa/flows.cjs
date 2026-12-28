const { existsSync, globSync, mkdirSync, writeFileSync } = require("node:fs");
const { basename, join } = require("node:path");
const { command } = require("./checks.cjs");
const { device, serial, paths, limits } = require("./settings.cjs");
const { identify, setScale, withDevice } = require("./device.cjs");
const { checkPackage, fingerprint } = require("./source.cjs");

const scenarios = {
  guest: {
    roots: ["src/app/GuestApp.tsx", "tests/localQa/flows/guest.yaml"],
    finalImage: "guest-return.png",
    steps: "게스트 캘린더 → 튜토리얼 → 내역 추가 → 로그인 화면 → 메인 복귀",
    related: [
      "src/app/GuestApp.tsx",
      "src/components/tutorial/ScreenTutorial.tsx",
      "src/contexts/AppWindow.ios.tsx",
    ],
  },
  chart: {
    roots: [
      "src/components/chartScreen/ChartSheetContent.tsx",
      "src/components/chartScreen/ChartMonthPageContent.tsx",
      "maestro/memberFixtures.ts",
      "tests/localQa/flows/chart.yaml",
    ],
    finalImage: "chart-collapsed.png",
    steps: "그 외 펼치기 → 분류별 검색 → 분석으로 돌아가기 → 접기",
    related: [
      "src/components/monthlyInsights/MonthlyShareBreakdown.tsx",
      "src/screens/AllEntriesScreen.tsx",
    ],
  },
  composer: {
    roots: [
      "src/components/entryComposer/EntryComposer.tsx",
      "maestro/memberFixtures.ts",
      "tests/localQa/flows/composer.yaml",
    ],
    finalImage: "member-long.png",
    steps: "샘플 내역 등록 → 추가 정보 → 대상 구성원 → 지민 → 긴 이름",
    related: [
      "src/components/EntryTargetMemberSelector.tsx",
      "src/components/EntryTargetMemberSelector.ios.tsx",
      "src/components/entryComposer/EntryComposerHeader.ios.tsx",
    ],
  },
};

function startupFailure(log, hasResult, images) {
  return (
    !hasResult && !images.length && /failed to start adb server|cannot connect to daemon/i.test(log)
  );
}

function runFlow(folder, name, size, retry = false) {
  identify();
  const id = name + "-" + size;
  const directory = retry ? id + "-retry" : id;
  const path = join(folder, directory);
  mkdirSync(path, { recursive: true });
  const flow = join(__dirname, "flows", name + ".yaml");
  const args = [
    "--enable-native-access=ALL-UNNAMED",
    "-Dfile.encoding=UTF-8",
    "-classpath",
    paths.maestro,
    "maestro.cli.AppKt",
    "--device",
    serial,
    "test",
    "--no-ansi",
    "--format",
    "JUNIT",
    "--output",
    join(path, "results.xml"),
    "--debug-output",
    path,
    "--flatten-debug-output",
    "--test-output-dir",
    path,
    "-e",
    "QA_APP=" + device.package,
    "-e",
    "QA_SCREEN=" + device.screen[name],
    flow,
  ];
  const { ok, log } = command(paths.java, args, {
    timeout: limits.flow,
    env: { ...process.env, MAESTRO_CLI_NO_ANALYTICS: "1", ANDROID_AVD_HOME: paths.avd },
  });
  writeFileSync(join(path, "flow.log"), log);
  const scenario = scenarios[name];
  const images = globSync("**/*.png", { cwd: path }).map((file) =>
    (directory + "/" + file).replaceAll("\\", "/"),
  );
  const hasResult = existsSync(join(path, "results.xml"));
  // A transient ADB startup failure precedes any app assertion. Keep that log
  // and retry the one affected flow. Never retry a failed assertion into a pass.
  if (!retry && startupFailure(log, hasResult, images)) {
    return runFlow(folder, name, size, true);
  }
  const complete = hasResult && images.some((file) => basename(file) === scenario.finalImage);
  const status = !ok && hasResult ? "fail" : ok && complete ? "pass" : "blocked";
  return {
    id,
    status,
    images,
    scale: device.fontScale[size],
    logFile: directory + "/flow.log",
    retryLog: retry ? id + "/flow.log" : undefined,
    ...scenario,
    detail: !ok
      ? log.split(/\r?\n/).find((line) => /FAILED|Error|Exception/i.test(line)) || log.slice(-500)
      : complete
        ? undefined
        : "검증 결과나 마지막 화면 캡처가 없습니다.",
  };
}

function ensurePackage(folder, source) {
  try {
    return checkPackage(source);
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "QA_STALE") throw error;
    const { ok, log } = command(process.execPath, [join(__dirname, "build.cjs")], {
      timeout: limits.build,
    });
    writeFileSync(join(folder, "android-build.log"), log);
    if (!ok) throw new Error("격리된 테스트 APK 갱신 실패. android-build.log를 확인하세요.");
    return checkPackage(source);
  }
}

async function runAndroid(folder, selected) {
  const results = [];
  if (!selected.length) return results;
  try {
    const stamp = ensurePackage(folder, fingerprint());
    await withDevice(stamp.apk, async () => {
      for (const [size, scale] of Object.entries(device.fontScale)) {
        setScale(scale);
        for (const flow of selected) results.push(runFlow(folder, flow, size));
      }
    });
    results.unshift({ id: "android", status: "pass", source: stamp.source, installed: stamp.apk });
  } catch (error) {
    results.push({ id: "android", status: "blocked", detail: error.message });
  }
  return results;
}
module.exports = { runAndroid, scenarios, startupFailure };
