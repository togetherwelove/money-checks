import { supabase } from "../supabase";
import type { NotificationPermissionState } from "./pushNotifications";

export type { NotificationPermissionState } from "./pushNotifications";

const publicKey = process.env.EXPO_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY?.trim();
const workerPath = "/ledger-push-worker.js";
const subscriptionsTable = "web_push_subscriptions";

export function isPushNotificationSupported(): boolean {
  return Boolean(
    publicKey &&
      globalThis.isSecureContext &&
      "Notification" in globalThis &&
      "PushManager" in globalThis &&
      "serviceWorker" in globalThis.navigator,
  );
}

export async function readPushNotificationPermission(): Promise<NotificationPermissionState> {
  return isPushNotificationSupported() ? Notification.permission : "unsupported";
}

export async function requestPushNotificationPermission(
  userId: string,
): Promise<NotificationPermissionState> {
  if (!isPushNotificationSupported()) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission === "granted") await syncPushRegistration(userId);
  return permission;
}

export async function syncPushRegistration(userId: string): Promise<void> {
  if (!publicKey || (await readPushNotificationPermission()) !== "granted") return;
  await navigator.serviceWorker.register(workerPath);
  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      applicationServerKey: publicKey,
      userVisibleOnly: true,
    }));
  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth)
    throw new Error("브라우저 알림 구독 정보가 비어 있어요.");
  const { error } = await supabase.from(subscriptionsTable).upsert({
    endpoint,
    user_id: userId,
    p256dh: keys.p256dh,
    auth: keys.auth,
  });
  if (error) throw error;
}

export async function unregisterWebPush(userId: string): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration(workerPath);
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  try {
    const { error } = await supabase
      .from(subscriptionsTable)
      .delete()
      .eq("user_id", userId)
      .eq("endpoint", subscription.endpoint);
    if (error) throw error;
  } finally {
    await subscription.unsubscribe();
  }
}

export async function registerNotificationActionCategories(): Promise<void> {}
