import { Linking } from "react-native";

export async function openSubscriptionManagement(): Promise<void> {
  await Linking.openURL("https://apps.apple.com/account/subscriptions");
}
