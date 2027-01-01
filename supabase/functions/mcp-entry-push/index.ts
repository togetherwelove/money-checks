import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resolveSupabaseAdminKey } from "../_shared/supabaseAdminKey.ts";
import { deliverPush } from "../send-push-notifications/sendPushNotificationsHandler.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, resolveSupabaseAdminKey(Deno.env.get.bind(Deno.env)), {
  auth: { autoRefreshToken: false, persistSession: false },
});
const noncePattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

Deno.serve(async (request) => {
  const nonce = request.headers.get("x-mcp-dispatch") ?? "";
  if (request.method !== "POST" || !noncePattern.test(nonce)) return new Response(null, { status: 401 });
  // Only a single-use database ticket can select an event. Never trust request payloads.
  const { data, error } = await db.rpc("claim_mcp_push", { ticket: nonce });
  if (error) return new Response(null, { status: 503 });
  if (!data) return new Response(null, { status: 403 });
  let outcome = "retry";
  let started = false;
  let acceptedCount = 0;
  try {
    const response = await deliverPush(db, {
      route: "book-members",
      bookId: data.book_id,
      event: {
        type: "other_member_created_entry",
        entryId: data.entry_id,
        mcpEntryCount: data.entry_count ?? 1,
        mcpIncomeCount: data.income_count ?? undefined,
        mcpEntryDates: data.entry_dates ?? undefined,
        actorName: data.actor_name,
        bookName: data.book_name,
      },
    }, data.actor_id, () => { started = true; });
    const result = await response.json();
    acceptedCount = result.acceptedCount ?? 0;
    if (response.ok) outcome = "sent";
    else if (result.sentCount || result.failures?.some(
      (failure: { code: string }) => failure.code === "InvalidPushTicket",
    )) outcome = "review";
  } catch {
    if (started) outcome = "review";
  }
  const finished = await db.rpc("finish_mcp_push", { ticket: nonce, outcome });
  return Response.json({ acceptedCount }, {
    status: finished.error || outcome !== "sent" ? 502 : 200,
  });
});
