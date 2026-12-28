const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");
const { createClient } = require("@supabase/supabase-js");

const file = "supabase/functions/sync-revenuecat-subscription/syncRevenueCatSubscriptionHandler.ts";
const { outputText } = ts.transpileModule(
  fs.readFileSync(path.join(__dirname, "..", file), "utf8"),
  {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  },
);

for (const [storeTier, savedTier] of [
  ["free", "plus"],
  ["free", "free"],
  ["plus", "plus"],
]) {
  test(`subscription sync returns stored ${savedTier} when the store reports ${storeTier}`, async () => {
    const userId = "test-user";
    const supabaseUrl = "https://test.invalid";
    const entitlements = storeTier === "plus" ? { plus: { expires_date: null } } : {};
    const handlers = {};
    vm.runInNewContext(outputText, {
      exports: handlers,
      Response,
      fetch: async () => Response.json({ subscriber: { entitlements } }),
    });
    const client = createClient(supabaseUrl, "test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: async (input, init) => {
          const url = new URL(input);
          assert.equal(init.method, "PATCH");
          assert.equal(url.pathname, "/rest/v1/profiles");
          assert.equal(url.searchParams.get("id"), `eq.${userId}`);
          assert.equal(url.searchParams.get("select"), "subscription_tier");
          assert.deepEqual(JSON.parse(init.body), { subscription_tier: storeTier });
          return Response.json({ subscription_tier: savedTier });
        },
      },
    });
    client.auth.getUser = async () => ({ data: { user: { id: userId } }, error: null });
    const response = await handlers.handleSyncRevenueCatSubscriptionRequest(
      new Request(supabaseUrl, { method: "POST", headers: { Authorization: "Bearer test" } }),
      {
        createAdminClient: () => client,
        plusEntitlementId: "plus",
        revenueCatSecretApiKey: "test",
        serviceRoleKey: "test",
        supabaseUrl,
      },
    );
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      success: true,
      subscriptionTier: savedTier,
      retainedPlus: storeTier === "free" && savedTier === "plus",
    });
  });
}
