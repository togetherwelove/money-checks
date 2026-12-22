const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const env = {
  CI: "1",
  NODE_ENV: "production",
  EXPO_NO_DOTENV: "1",
  EXPO_NO_TELEMETRY: "1",
  EXPO_OFFLINE: "1",
  APP_VARIANT: "development",
  ENTRY_FILE: "tests/prQa/entry.tsx",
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
  'import qa from "./tests/prQa/device.json";',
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
  writeFileSync(join(app, "index.ts"), 'import "./tests/prQa/entry";\n');
  const sampleIds = { EXPO_PUBLIC_ADMOB_IOS_APP_ID: "ca-app-pub-3940256099942544~1458002511" };
  writeFileSync(join(app, "eas.json"), JSON.stringify({ build: { base: { env: sampleIds } } }));
  writeFileSync(join(app, "eas-project.json"), "{}");
}

module.exports = { configureCopy, isolatedEnvironment };
