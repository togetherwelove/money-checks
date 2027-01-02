import { type ComponentRef, type ReactNode, useRef } from "react";
import { Keyboard, View } from "react-native";
import { AssetLinkCopy } from "../../constants/assetLink";
import { PaymentAssetCopy as Copy, PaymentAssetUi as Ui } from "../../constants/paymentAssets";
import { paymentAssetName } from "../../lib/payments/paymentAssets";
import type { PaymentAssetChoice, PaymentCashAsset } from "../../types/paymentAsset";
import { MenuView, type MenuAction } from "../AppMenu";

type Props = {
  label: string;
  cash: PaymentCashAsset[];
  value?: PaymentAssetChoice;
  allowAsk?: boolean;
  disabled?: boolean;
  onSelect: (value?: PaymentAssetChoice) => void;
  children: (value: string) => ReactNode;
};

const accessibilityActions = [{ name: "activate" }];

export function PaymentAssetMenu({
  label,
  cash,
  value,
  allowAsk,
  disabled,
  onSelect,
  children,
}: Props) {
  const actions: MenuAction[] = cash.map((asset) => ({
    id: asset.id,
    title: paymentAssetName(asset),
    state: asset.id === value ? "on" : "off",
  }));
  actions.push({
    id: Ui.skipAction,
    title: AssetLinkCopy.none,
    state: value === null ? "on" : "off",
  });
  if (allowAsk)
    actions.unshift({
      id: Ui.askAction,
      title: Copy.ask,
      state: value === undefined ? "on" : "off",
    });
  const display =
    actions.find((action) => action.state === "on")?.title ??
    (value ? AssetLinkCopy.unavailableShort : Copy.choose);
  return (
    <PaymentMenu
      label={label}
      display={display}
      actions={actions}
      disabled={disabled}
      onSelect={(event) => {
        if (event === Ui.askAction && allowAsk) onSelect(undefined);
        else if (event === Ui.skipAction) onSelect(null);
        else if (cash.some((asset) => asset.id === event)) onSelect(event);
      }}
    >
      {children(display)}
    </PaymentMenu>
  );
}

export function PaymentMenu({
  label,
  display,
  actions,
  onSelect,
  disabled,
  children,
}: {
  label: string;
  display: string;
  actions: MenuAction[];
  onSelect: (event: string) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  const menu = useRef<ComponentRef<typeof MenuView>>(null);
  return (
    <MenuView
      ref={menu}
      actions={actions}
      isAnchoredToRight
      onOpenMenu={() => Keyboard.dismiss()}
      onPressAction={({ nativeEvent: { event } }) => {
        if (!disabled) onSelect(event);
      }}
    >
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: display }}
        accessibilityState={{ disabled }}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={() => {
          if (!disabled) menu.current?.show();
        }}
      >
        {children}
      </View>
    </MenuView>
  );
}
