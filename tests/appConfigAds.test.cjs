const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const ts = require("typescript");

function loadAppConfig(overrides = {}) {
  const env = {
    EXPO_PUBLIC_ADMOB_IOS_APP_ID: "ca-app-pub-1234567890123456~1234567890",
    ...overrides,
  };
  const exports = {};
  const source = ts.transpileModule(
    fs.readFileSync(path.join(__dirname, "../app.config.ts"), "utf8"),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
    },
  ).outputText;
  vm.runInNewContext(source, {
    exports,
    __dirname: path.resolve(__dirname, ".."),
    process: { env },
    require: (name) => {
      if (name === "node:path") return path;
      if (name === "node:fs")
        return {
          existsSync: () => true,
          readFileSync: (file) =>
            String(file).endsWith("eas.json")
              ? '{"build":{"base":{"env":{}}}}'
              : '{"version":"1.0.0"}',
        };
      if (name === "@expo/env") return { loadProjectEnv() {} };
      if (name === "./app-brand.json") return {};
      if (name === "./src/notifications/config/androidChannel.json")
        return require("../src/notifications/config/androidChannel.json");
      if (name === "./password-recovery.json") return require("../password-recovery.json");
      if (name === "./eas-project.json") return { projectId: "test" };
      throw Error(`Unexpected config dependency: ${name}`);
    },
  });
  return exports.default;
}

test("both store platforms use the linked Expo project, while development stays offline for updates", () => {
  const prod = loadAppConfig({ APP_VARIANT: "production" });
  assert.equal(prod.runtimeVersion.policy, "appVersion");
  assert.equal(prod.updates.url, `https://u.expo.dev/${prod.extra.eas.projectId}`);
  assert.equal(prod.updates.enabled, true);
  assert.equal(prod.updates.checkAutomatically, "ON_LOAD");
  assert.equal(prod.updates.fallbackToCacheTimeout, 0);
  assert.equal(loadAppConfig({ APP_VARIANT: "development" }).updates.enabled, false);
  const { build } = require("../eas.json");
  assert.equal(build.production.channel, "production");
  assert.equal(build.preview.channel, "preview");
  assert.notEqual(build.preview.channel, build.production.channel);
});

test("photo attachments use the library without camera or microphone permissions", () => {
  const { plugins } = loadAppConfig();
  const [, picker] = plugins.find(([name]) => name === "expo-image-picker");
  assert.match(picker.photosPermission, /사진 보관함/);
  assert.equal(picker.cameraPermission, false);
  assert.equal(picker.microphonePermission, false);
});

function loadAdConfig(androidAppId) {
  return loadAppConfig({ EXPO_PUBLIC_ADMOB_ANDROID_APP_ID: androidAppId }).plugins.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === "react-native-google-mobile-ads",
  )[1];
}

test("development and production support iPhone rotation and resizable iPad windows", () => {
  for (const APP_VARIANT of ["development", "production"]) {
    const config = loadAppConfig({ APP_VARIANT });
    assert.equal(config.orientation, "default");
    assert.equal(config.ios.supportsTablet, true);
    assert.notEqual(config.ios.requireFullScreen, true);
    assert.notEqual(config.ios.infoPlist?.UIRequiresFullScreen, true);
  }
});

test("Android Firebase config is scoped to the app variant and uses the runtime notification channel", () => {
  const channel = require("../src/notifications/config/androidChannel.json");
  const env = { GOOGLE_SERVICES_JSON: "/store/google-services.json" };
  const production = loadAppConfig(env);
  assert.equal(production.android.googleServicesFile, env.GOOGLE_SERVICES_JSON);
  assert.equal(
    production.plugins.find((plugin) => plugin[0] === "expo-notifications")[1].defaultChannel,
    channel.id,
  );
  const dev = { ...env, APP_VARIANT: "development" };
  assert.equal(loadAppConfig(dev).android.googleServicesFile, undefined);
  assert.equal(
    loadAppConfig({ ...dev, GOOGLE_SERVICES_JSON_DEV: "/dev/google-services.json" }).android
      .googleServicesFile,
    "/dev/google-services.json",
  );
});

test("local Expo config always passes the Android test App ID to the AdMob plugin", () => {
  const config = loadAdConfig();
  assert.equal(config.androidAppId, "ca-app-pub-3940256099942544~3347511713");
  assert.equal(config.iosAppId, "ca-app-pub-1234567890123456~1234567890");
});

test("configured Android App ID overrides the development default and invalid IDs fail early", () => {
  const appId = "ca-app-pub-1234567890123456~0987654321";
  assert.equal(loadAdConfig(appId).androidAppId, appId);
  assert.throws(() => loadAdConfig("invalid"), /EXPO_PUBLIC_ADMOB_ANDROID_APP_ID/);
});
