const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");

function resolveKey(env, os = "ios") {
  const load = modules({ "react-native": { Platform: { OS: os } } }, { process: { env } });
  return load("src/lib/subscription/revenueCatApiKey.ts").getRevenueCatPublicApiKey();
}

const storeEnv = {
  EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: "goog_fixture",
  EXPO_PUBLIC_REVENUECAT_IOS_API_KEY: "appl_fixture",
  EXPO_PUBLIC_REVENUECAT_API_KEY: "appl_fallback",
  EXPO_PUBLIC_REVENUECAT_TEST_API_KEY: "test_fixture",
};

test("development selects only Test Store and never falls back to Apple products", () => {
  const env = { ...storeEnv, EXPO_PUBLIC_APP_VARIANT: "development" };
  assert.equal(resolveKey(env), "test_fixture");
  assert.equal(resolveKey(env, "android"), "test_fixture");
  assert.equal(resolveKey({ ...env, EXPO_PUBLIC_REVENUECAT_TEST_API_KEY: "" }), "");
  assert.throws(
    () => resolveKey({ ...env, EXPO_PUBLIC_REVENUECAT_TEST_API_KEY: "appl_wrong" }),
    /requires a test_/,
  );
});

test("production and an unspecified variant retain Apple keys even with Test Store configured", () => {
  assert.equal(resolveKey(storeEnv), "appl_fixture");
  assert.equal(resolveKey({ ...storeEnv, EXPO_PUBLIC_APP_VARIANT: "production" }), "appl_fixture");
  assert.equal(
    resolveKey({ ...storeEnv, EXPO_PUBLIC_REVENUECAT_IOS_API_KEY: "" }),
    "appl_fallback",
  );
});

test("Android only uses the Google Play key and refuses other stores", () => {
  assert.equal(resolveKey(storeEnv, "android"), "goog_fixture");
  assert.equal(
    resolveKey({ ...storeEnv, EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: "" }, "android"),
    "",
  );
  for (const value of ["appl_wrong", "test_wrong"]) {
    assert.throws(() =>
      resolveKey({ ...storeEnv, EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: value }, "android"),
    );
  }
  assert.throws(() =>
    resolveKey({ ...storeEnv, EXPO_PUBLIC_REVENUECAT_IOS_API_KEY: "goog_wrong" }),
  );
});

test("production rejects a test key in either Apple key variable", () => {
  assert.throws(
    () => resolveKey({ ...storeEnv, EXPO_PUBLIC_REVENUECAT_IOS_API_KEY: "test_wrong" }),
    /production app/,
  );
  assert.throws(
    () => resolveKey({ EXPO_PUBLIC_REVENUECAT_API_KEY: "test_wrong" }),
    /production app/,
  );
});
