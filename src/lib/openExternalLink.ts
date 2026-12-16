import { Linking } from "react-native";
import { HelpCopy } from "../constants/help";
import { showNativeToast } from "./nativeToast";

export async function openExternalLink(url: string, errorMessage: string = HelpCopy.linkError) {
  try {
    await Linking.openURL(url);
  } catch {
    showNativeToast(errorMessage);
  }
}
