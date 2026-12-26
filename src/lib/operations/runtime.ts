import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { Platform } from "react-native";
import recovery from "../../../password-recovery.json";
import type { AppEnvironment } from "../../constants/appPromotions";
import { getAppVersionLabel } from "../appVersion";

// The native channel cannot be switched by a remote setting or campaign.
export const environment: AppEnvironment =
  Updates.channel === "production" ? "production" : "preview";
export const platform = Platform.OS;
export const version = getAppVersionLabel();
const storeId = Constants.expoConfig?.extra?.appStoreId;
export const updateUrl =
  platform === "android"
    ? `https://play.google.com/store/apps/details?id=${recovery.applicationId}`
    : typeof storeId === "string" && /^\d+$/.test(storeId)
      ? `https://apps.apple.com/app/id${storeId}`
      : null;
