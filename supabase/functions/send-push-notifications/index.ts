import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { createWebPushSender } from "./sendWebPush.ts";
import { handleSendPushNotificationsRequest } from "./sendPushNotificationsHandler.ts";

import { resolveSupabaseAdminKey } from "../_shared/supabaseAdminKey.ts";

const env = {
  serviceRoleKey: resolveSupabaseAdminKey((name) => Deno.env.get(name)),
  supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
};

const sendWebPush = createWebPushSender({
  subject: Deno.env.get("WEB_PUSH_VAPID_SUBJECT"),
  publicKey: Deno.env.get("WEB_PUSH_VAPID_PUBLIC_KEY"),
  privateKey: Deno.env.get("WEB_PUSH_VAPID_PRIVATE_KEY"),
});

Deno.serve(async (request) => {
  return handleSendPushNotificationsRequest(request, {
    createAdminClient: () =>
      createClient(env.supabaseUrl, env.serviceRoleKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }),
    sendWebPush,
    serviceRoleKey: env.serviceRoleKey,
    supabaseUrl: env.supabaseUrl,
  });
});
