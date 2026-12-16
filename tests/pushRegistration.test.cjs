const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const channel = require("../src/notifications/config/androidChannel.json");

function setup(os, { granted = true, isDevice = true, failFirstChannel = false } = {}) {
  const events = [];
  const saved = [];
  const registered = [];
  const status = granted ? "granted" : "denied";
  const load = modules({
    "react-native": { Platform: { OS: os } },
    "expo-constants": { easConfig: { projectId: "test-project" } },
    "expo-device": { isDevice },
    "expo-notifications": {
      setNotificationHandler() {},
      AndroidImportance: { HIGH: 4 },
      async setNotificationChannelAsync(id, options) {
        events.push("channel");
        assert.equal(id, channel.id);
        assert.equal(options.name, channel.name);
        if (failFirstChannel) {
          failFirstChannel = false;
          throw new Error("channel failure");
        }
      },
      async getPermissionsAsync() {
        return { status };
      },
      async requestPermissionsAsync() {
        events.push("permission");
        return { status };
      },
      async getExpoPushTokenAsync({ projectId }) {
        assert.equal(projectId, "test-project");
        events.push("token");
        return { data: "ExpoPushToken[new]" };
      },
    },
    "../appStorage": {
      appStorage: {
        getItem: () => "ExpoPushToken[old]",
        setItem: (_, value) => saved.push(value),
      },
    },
    "../supabase": {
      supabase: {
        async rpc(name, params) {
          assert.equal(name, "sync_push_device_token");
          registered.push({ ...params });
          return { error: null };
        },
      },
    },
  });
  return { ...load("src/lib/notifications/pushNotifications.ts"), events, registered, saved };
}

for (const os of ["android", "ios"]) {
  test(`${os} registers its actual platform and sends the previous token`, async () => {
    const push = setup(os);
    assert.equal(await push.requestPushNotificationPermission("user"), "granted");
    assert.deepEqual(
      push.events,
      os === "android" ? ["channel", "permission", "token"] : ["permission", "token"],
    );
    assert.deepEqual(push.registered, [
      {
        next_expo_push_token: "ExpoPushToken[new]",
        next_platform: os,
        previous_expo_push_token: "ExpoPushToken[old]",
      },
    ]);
    assert.deepEqual(push.saved, ["ExpoPushToken[new]"]);
  });
}

test("a previously granted Android installation initializes the channel once and can retry failures", async () => {
  const push = setup("android", { failFirstChannel: true });
  await assert.rejects(push.syncPushRegistration("user"), /channel failure/);
  assert.equal(push.registered.length, 0);
  await push.syncPushRegistration("user");
  await push.syncPushRegistration("user");
  assert.deepEqual(push.events, ["channel", "channel", "token", "token"]);
});

test("denied permission or an unsupported device never registers a token", async () => {
  const denied = setup("android", { granted: false });
  assert.equal(await denied.requestPushNotificationPermission("user"), "denied");
  assert.deepEqual(denied.events, ["channel", "permission"]);
  const simulator = setup("android", { isDevice: false });
  assert.equal(await simulator.requestPushNotificationPermission("user"), "unsupported");
  assert.deepEqual(simulator.events, []);
});
