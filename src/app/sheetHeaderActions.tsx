import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import { IconActionButton } from "../components/IconActionButton";
import { getAppColors } from "../constants/colors";

export function sheetCloseOptions(
  label: string,
  onClose: () => void,
  disabled = false,
): NativeStackNavigationOptions {
  const handleClose = () => {
    if (!disabled) onClose();
  };
  return {
    headerLeft: () => (
      <IconActionButton
        icon="x"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={handleClose}
      />
    ),
    unstable_headerLeftItems: () => [
      {
        type: "button",
        label,
        accessibilityLabel: label,
        icon: { type: "sfSymbol", name: "xmark" },
        tintColor: getAppColors().text,
        disabled,
        onPress: handleClose,
      },
    ],
  };
}

export function sheetConfirmOptions(
  label: string,
  onConfirm: () => void,
  disabled: boolean,
): NativeStackNavigationOptions {
  const handleConfirm = () => {
    if (!disabled) onConfirm();
  };
  return {
    headerRight: () => (
      <IconActionButton
        icon="check"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={handleConfirm}
      />
    ),
    unstable_headerRightItems: () => [
      {
        type: "button",
        label,
        accessibilityLabel: label,
        icon: { type: "sfSymbol", name: "checkmark" },
        variant: "prominent",
        tintColor: getAppColors().primary,
        disabled,
        onPress: handleConfirm,
      },
    ],
  };
}
