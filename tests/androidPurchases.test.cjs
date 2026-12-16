const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");

function setup(os = "android") {
  const opened = [];
  const configured = [];
  const purchases = [];
  const monthly = {
    identifier: "$rc_monthly",
    product: { identifier: "plus:monthly", priceString: "₩770" },
  };
  const support = ["support_small", "support_medium", "support_large"].map((identifier) => ({
    identifier,
    product: { identifier, priceString: "₩1,000" },
  }));
  const sdk = {
    configure: (options) => configured.push({ ...options }),
    isConfigured: async () => true,
    getOfferings: async () => ({
      current: { availablePackages: [monthly] },
      all: { support: { availablePackages: support } },
    }),
    getCustomerInfo: async () => ({ entitlements: { active: { plus: { store: "PLAY_STORE" } } } }),
    purchasePackage: async (item) => purchases.push(item.identifier),
  };
  const load = modules(
    {
      "react-native": {
        Platform: { OS: os },
        Linking: { openURL: async (url) => opened.push(url) },
      },
      "react-native-purchases": sdk,
      "../logAppError": { logAppWarning() {} },
      "./subscriptionClient": {
        configureSubscriptionClient: (id) => client.configureSubscriptionClient(id),
      },
      "./colors": { getAppColors: () => ({}) },
    },
    {
      process: {
        env: {
          EXPO_PUBLIC_REVENUECAT_IOS_API_KEY: "appl_ios",
          EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: "goog_android",
        },
      },
    },
  );
  const client = load("src/lib/subscription/subscriptionClient.native.ts");
  const tips = load("src/lib/subscription/supportClient.native.ts");
  const { openSubscriptionManagement } = load(
    "src/lib/subscription/openSubscriptionManagement.native.ts",
  );
  return { client, tips, sdk, opened, configured, purchases, manage: openSubscriptionManagement };
}

test("Android subscription and support purchases share one Play SDK configuration", async () => {
  const { client, tips, purchases, configured } = setup();
  await client.configureSubscriptionClient("member");
  const snapshot = await client.loadSubscriptionSnapshot();
  assert.equal(snapshot.hasAvailablePlusPackage, true);
  assert.equal(snapshot.tier, "plus");
  await client.purchasePlusPackage();
  const { packages } = await tips.loadSupportSnapshot("member");
  for (const item of packages) await tips.purchaseSupportPackage("member", item.identifier);
  assert.deepEqual(configured, [{ apiKey: "goog_android", appUserID: "member" }]);
  assert.deepEqual(purchases, ["$rc_monthly", "support_large", "support_medium", "support_small"]);
});

test("subscription management follows the purchasing store, with a device fallback", async () => {
  const play = "https://play.google.com/store/account/subscriptions";
  const apple = "https://apps.apple.com/account/subscriptions";
  const android = setup();
  android.sdk.getCustomerInfo = async () => ({ managementURL: apple });
  await android.manage();
  android.sdk.getCustomerInfo = async () => {
    throw new Error("offline");
  };
  await android.manage();
  assert.deepEqual(android.opened, [apple, play]);

  const ios = setup("ios");
  await ios.manage();
  const deepLink = play + "?sku=plus&package=com.chanwook.moneychecks";
  ios.sdk.getCustomerInfo = async () => ({ managementURL: deepLink });
  await ios.manage();
  ios.sdk.isConfigured = async () => false;
  await ios.manage();
  assert.deepEqual(ios.opened, [play, deepLink, apple]);
});
