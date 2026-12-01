import webPush from "npm:web-push@3.6.7";

type SubscriptionRow = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

type SubscriptionClient = {
  from: (name: string) => {
    select: (columns: string) => {
      in: (column: string, users: string[]) => PromiseLike<{
        data: SubscriptionRow[] | null;
        error: unknown;
      }>;
    };
    delete: () => {
      in: (column: string, endpoints: string[]) => PromiseLike<{ error: unknown }>;
    };
  };
};

const tableName = "web_push_subscriptions";
const providerHosts = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
  "wns.windows.com",
  "notify.windows.com",
]);
const batchSize = 20;
const timeoutMs = 5000;

export function isTrustedPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.port && !url.username && !url.password && !url.hash &&
      (providerHosts.has(url.hostname) ||
        (url.hostname === "jmt17.google.com" && url.pathname.startsWith("/fcm/send/")) || url.hostname.endsWith(".notify.windows.com") ||
        url.hostname.endsWith(".push.apple.com"));
  } catch {
    return false;
  }
}

export function createWebPushSender(config: { subject?: string; publicKey?: string; privateKey?: string }) {
  const { subject, publicKey, privateKey } = config;
  if (!subject || !publicKey || !privateKey) return undefined;

  return async (client: unknown, userIds: string[], tag: string): Promise<number> => {
    const db = client as SubscriptionClient;
    const { data, error } = await db.from(tableName).select("endpoint,p256dh,auth").in("user_id", userIds);
    if (error) throw new Error("Could not load browser notification subscriptions.");
    const subscriptions = data ?? [];
    const staleEndpoints: string[] = [];
    let sent = 0;
    for (let offset = 0; offset < subscriptions.length; offset += batchSize) {
      const batch = subscriptions.slice(offset, offset + batchSize);
      await Promise.all(batch.map(async ({ endpoint, p256dh, auth }) => {
        if (!isTrustedPushEndpoint(endpoint)) return;
        try {
          await webPush.sendNotification(
            { endpoint, keys: { p256dh, auth } },
            JSON.stringify({ title: "알뜰", body: "가계부에 새 알림이 있어요.", tag }),
            { timeout: timeoutMs, vapidDetails: { subject, publicKey, privateKey } },
          );
          sent++;
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) staleEndpoints.push(endpoint);
          else console.warn("[web-push] delivery rejected", status ?? "unknown");
        }
      }));
    }
    if (staleEndpoints.length > 0) {
      const { error } = await db.from(tableName).delete().in("endpoint", staleEndpoints);
      if (error) console.warn("[web-push] expired subscription cleanup failed");
    }
    return sent;
  };
}
