import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import { SupportContactCopy } from "../constants/supportContact";
import { sheetCloseOptions, sheetConfirmOptions } from "./sheetHeaderActions";

export function getSupportContactSheetOptions(onClose: () => void): NativeStackNavigationOptions {
  return {
    presentation: "formSheet",
    animation: "slide_from_bottom",
    sheetGrabberVisible: true,
    headerBackVisible: false,
    ...sheetCloseOptions(SupportContactCopy.closeAction, onClose),
  };
}

export function getSupportContactSendOptions(
  onSend: () => void,
  disabled: boolean,
): NativeStackNavigationOptions {
  return sheetConfirmOptions(SupportContactCopy.sendAction, onSend, disabled);
}
