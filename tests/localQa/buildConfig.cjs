const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { device } = require("./settings.cjs");

const env = {
  CI: "1",
  NODE_ENV: "production",
  EXPO_NO_DOTENV: "1",
  EXPO_NO_TELEMETRY: "1",
  EXPO_OFFLINE: "1",
  APP_VARIANT: "development",
  ENTRY_FILE: "tests/localQa/entry.tsx",
  EXPO_PUBLIC_APP_VARIANT: "development",
  EXPO_PUBLIC_SUPABASE_URL: "https://qa.invalid",
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "isolated-qa",
};

function isolatedEnvironment() {
  const result = { ...process.env };
  for (const key of Object.keys(result)) {
    if (/^(EXPO_|EAS_|GOOGLE_|SUPABASE_|OPENAI_|MAESTRO_)/i.test(key)) delete result[key];
  }
  return { ...result, ...env };
}

const override = [
  'import qa from "./tests/localQa/device.json";',
  "export default {",
  "  ...config, name: qa.appName, slug: qa.scheme, scheme: qa.scheme,",
  "  extra: {}, updates: { enabled: false },",
  '  android: { package: qa.package, blockedPermissions: ["android.permission.INTERNET"], allowBackup: false },',
  "};",
].join("\n");

function configureCopy(app) {
  const file = join(app, "app.config.ts");
  const config = readFileSync(file, "utf8");
  const match = "export default config;";
  if (!config.includes(match)) throw new Error("Expo 설정 형식이 바뀌었습니다.");
  writeFileSync(file, config.replace(match, override));
  writeFileSync(join(app, "index.ts"), 'import "./tests/localQa/entry";\n');
  const sampleIds = { EXPO_PUBLIC_ADMOB_IOS_APP_ID: "ca-app-pub-3940256099942544~1458002511" };
  writeFileSync(join(app, "eas.json"), JSON.stringify({ build: { base: { env: sampleIds } } }));
  writeFileSync(join(app, "eas-project.json"), "{}");
}

function configureGradle(app) {
  const file = join(app, "android/app/build.gradle");
  const gradle = readFileSync(file, "utf8");
  const id = "applicationId '" + device.package + "'";
  if (!gradle.includes(id)) throw new Error("QA 전용 앱 식별자가 아닙니다.");
  const useLocalNinja = [
    "externalNativeBuild {",
    "  cmake {",
    '    def qaNinja = new File(System.getenv("LOCALAPPDATA"), "MoneyChecksQA/tools/ninja/ninja.exe")',
    '    arguments "-DCMAKE_MAKE_PROGRAM=" + qaNinja.absolutePath.replace(File.separator, "/"), "-DCMAKE_OBJECT_PATH_MAX=1024"',
    "  }",
    "}",
  ].join("\n");
  // Only the two copies in the isolated build directory need the long-path fix.
  for (const target of [file, join(app, "node_modules/expo-updates/android/build.gradle")]) {
    const text = readFileSync(target, "utf8");
    const block = "defaultConfig {";
    if (!text.includes(block)) throw new Error("Gradle 설정 형식이 바뀌었습니다.");
    writeFileSync(target, text.replace(block, block + "\n" + useLocalNinja));
  }
}

module.exports = { configureCopy, configureGradle, isolatedEnvironment };
