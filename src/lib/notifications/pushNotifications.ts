import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import androidChannel from "../../notifications/config/androidChannel.json";
import { PaymentConfig } from "../../constants/paymentNotifications";
import { paymentActions, withdrawalActions, isPaymentAlert } from "../payments/paymentAlerts";
import { buildNotificationActionCategoryDefinitions } from "./notificationActions";
import { syncPushDeviceToken } from "./pushDeviceTokens";

export type NotificationPermissionState = "default" | "denied" | "granted" | "unsupported";

const pushPlatform = Platform.OS === "android" || Platform.OS === "ios" ? Platform.OS : null;
let channelSetup: ReturnType<typeof Notifications.setNotificationChannelAsync> | undefined;

function prepareAndroidChannel() {
  if (pushPlatform !== "android") return;
  channelSetup ??= Notifications.setNotificationChannelAsync(androidChannel.id, {
    name: androidChannel.name,
    importance: Notifications.AndroidImportance.HIGH,
    sound: "default",
  }).catch((error) => {
    channelSetup = undefined;
    throw error;
  });
  return channelSetup;
}

Notifications.setNotificationHandler({
  handleNotification: async (notification) => ({
    shouldPlaySound: true,
    shouldSetBadge: !isPaymentAlert(notification?.request),
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function isPushNotificationSupported(): boolean {
  return Device.isDevice && pushPlatform !== null;
}

export async function readPushNotificationPermission(): Promise<NotificationPermissionState> {
  if (!isPushNotificationSupported()) {
    return "unsupported";
  }

  const settings = await Notifications.getPermissionsAsync();
  return mapExpoPermissionStatus(settings.status);
}

export async function requestPushNotificationPermission(
  userId: string,
): Promise<NotificationPermissionState> {
  if (!isPushNotificationSupported()) {
    return "unsupported";
  }

  await prepareAndroidChannel();
  const settings = await Notifications.requestPermissionsAsync();
  const permissionState = mapExpoPermissionStatus(settings.status);

  if (permissionState === "granted") {
    await syncPushRegistration(userId);
  }

  return permissionState;
}

export async function syncPushRegistration(userId: string): Promise<void> {
  if (!pushPlatform || !isPushNotificationSupported()) {
    return;
  }

  const permissionState = await readPushNotificationPermission();
  if (permissionState !== "granted") {
    return;
  }

  await prepareAndroidChannel();
  const projectId = resolveExpoProjectId();
  if (!projectId) {
    throw new Error("Expo project ID is required for push notifications.");
  }

  const expoPushToken = (
    await Notifications.getExpoPushTokenAsync({
      projectId,
    })
  ).data;

  await syncPushDeviceToken(expoPushToken, pushPlatform, userId);
}

export async function registerNotificationActionCategories(): Promise<void> {
  // Expo replaces the category set on iOS. Serialize the initial read-modify-write.
  if (pushPlatform === "ios") {
    await Notifications.setNotificationCategoryAsync(PaymentConfig.alertCategory, paymentActions);
    await Notifications.setNotificationCategoryAsync(
      PaymentConfig.withdrawalCategory,
      withdrawalActions,
    );
  }
  for (const category of buildNotificationActionCategoryDefinitions()) {
    await Notifications.setNotificationCategoryAsync(category.identifier, [...category.actions]);
  }
}

function mapExpoPermissionStatus(
  status: Notifications.PermissionStatus,
): NotificationPermissionState {
  if (status === "granted") {
    return "granted";
  }

  if (status === "denied") {
    return "denied";
  }

  return "default";
}

function resolveExpoProjectId(): string | null {
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? null;

  return typeof projectId === "string" && projectId.trim() ? projectId : null;
}
