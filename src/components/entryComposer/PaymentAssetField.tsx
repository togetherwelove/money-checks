import { useState } from "react";
import { Keyboard, Pressable, Switch, Text, View } from "react-native";
import { AppSettingsUi } from "../../constants/appSettings";
import { AssetLinkCopy as Link } from "../../constants/assetLink";
import { AssetConfig } from "../../constants/assets";
import { getAppColors } from "../../constants/colors";
import {
  EntryDetailRowStyle,
  getEntryDetailLabelStyle,
  getEntryDetailValueStyle,
} from "../../constants/entryDetailStyles";
import { AppScreenTitleUi, SectionLayout } from "../../constants/layout";
import { PaymentAssetCopy as Copy, PaymentAssetUi as Ui } from "../../constants/paymentAssets";
import { getPaymentAssetStyles } from "../../constants/paymentAssetStyles";
import { PaymentSources } from "../../constants/paymentNotifications";
import { getSwitchAppearance } from "../../constants/switchAppearance";
import { useAppTheme } from "../../hooks/useAppTheme";
import { paymentAssetName, type PaymentAssetState } from "../../lib/payments/paymentAssets";
import type { LedgerEntryDraft } from "../../types/ledger";
import type { PaymentAssetDraft } from "../../types/paymentAsset";
import { formatCurrency } from "../../utils/currency";
import { Feather, MaterialCommunityIcons } from "../AppIcons";
import { PaymentAssetMenu } from "../assets/PaymentAssetMenu";
import { EntryDetailCaption, EntryDetailCard } from "./EntryDetailCard";

type Props = {
  draft: LedgerEntryDraft;
  state: PaymentAssetState;
  disabled: boolean;
  canRemember: boolean;
  onChange: (payment: PaymentAssetDraft) => void;
  retry: () => void;
};

function AssetRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={EntryDetailRowStyle}>
      <Text style={getEntryDetailLabelStyle()}>{label}</Text>
      <View style={getPaymentAssetStyles().right}>
        <Text numberOfLines={2} style={getEntryDetailValueStyle()}>
          {value}
        </Text>
        <Feather
          name="chevron-down"
          color={getAppColors().primary}
          size={AppSettingsUi.selectionChevronIconSize}
        />
      </View>
    </View>
  );
}

export function PaymentAssetField({ draft, state, disabled, canRemember, onChange, retry }: Props) {
  useAppTheme();
  const [expanded, setExpanded] = useState(false);
  if (!state.visible) return null;
  const { source, preset, cash, selected, account, remember, issue } = state;
  const app = PaymentSources[source][0];
  const label = draft.type === "income" ? Link.deposit : Link.withdrawal;
  const styles = getPaymentAssetStyles();
  const colors = getAppColors();
  const name = account ? paymentAssetName(account) : Link.none;
  const changed = preset !== undefined && selected !== preset;
  const movement =
    selected === null
      ? Copy.noMovement
      : account && Number(draft.amount) > 0
        ? Copy.movement(formatCurrency(Number(draft.amount), AssetConfig.currency), draft.type)
        : selected
          ? ""
          : Copy.choose;
  const caption = changed && !remember && movement ? Copy.hint(Copy.once, movement) : movement;
  const choose = (choice?: string | null) => {
    if (disabled || choice === undefined || choice === selected) return;
    Keyboard.dismiss();
    onChange({ source, choice });
  };
  if (state.loading && selected !== null)
    return <EntryDetailCaption>{Copy.pending}</EntryDetailCaption>;
  if (!expanded && preset !== undefined && selected === preset && remember && !issue)
    return (
      <EntryDetailCard
        description={
          movement ? Copy.hint(Copy.defaultAsset(app), movement) : Copy.defaultAsset(app)
        }
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={Copy.hint(app, label)}
          accessibilityValue={{ text: name }}
          accessibilityState={{ expanded: false, disabled }}
          disabled={disabled}
          onPress={() => {
            Keyboard.dismiss();
            setExpanded(true);
          }}
        >
          <AssetRow label={label} value={name} />
        </Pressable>
      </EntryDetailCard>
    );

  const toggle = changed
    ? Copy.changeRule(app)
    : selected === null
      ? Copy.rememberNone(app, draft.type)
      : Copy.remember(app, draft.type);
  const tile = (id: string | null, title: string) => {
    const active = id === selected;
    const color = active ? colors.primary : colors.mutedText;
    return (
      <Pressable
        key={id ?? Ui.skipAction}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ selected: active, disabled }}
        disabled={disabled}
        onPress={() => choose(id)}
        style={[styles.tile, active && styles.selected]}
      >
        {active || id === null ? (
          <Feather
            name={active ? "check" : "x-circle"}
            size={AppScreenTitleUi.selectorIconSize}
            color={color}
          />
        ) : (
          <MaterialCommunityIcons
            name="wallet-outline"
            size={AppScreenTitleUi.selectorIconSize}
            color={color}
          />
        )}
        <Text style={[styles.name, active && styles.active]}>{title}</Text>
      </Pressable>
    );
  };
  return (
    <View style={SectionLayout.group} pointerEvents={disabled ? "none" : "auto"}>
      {cash.length <= Ui.maxInlineAccounts ? (
        <>
          <View style={SectionLayout.headingRow}>
            <Text style={getEntryDetailLabelStyle()}>{label}</Text>
            <Text accessibilityLiveRegion="polite" style={styles.caption}>
              {caption}
            </Text>
          </View>
          <View style={styles.choices}>
            {cash.map((asset) => tile(asset.id, paymentAssetName(asset)))}
            {tile(null, Link.none)}
          </View>
        </>
      ) : (
        <EntryDetailCard description={caption}>
          <PaymentAssetMenu
            label={label}
            value={selected}
            cash={cash}
            disabled={disabled}
            onSelect={choose}
          >
            {(value) => <AssetRow label={label} value={value} />}
          </PaymentAssetMenu>
        </EntryDetailCard>
      )}
      {issue && selected !== null ? <EntryDetailCaption warning>{issue}</EntryDetailCaption> : null}
      {issue === Link.loadError ? (
        <Pressable
          accessibilityRole="button"
          style={EntryDetailRowStyle}
          disabled={disabled}
          onPress={retry}
        >
          <Text style={getEntryDetailValueStyle()}>{Link.retry}</Text>
        </Pressable>
      ) : null}
      {canRemember ? (
        <View style={EntryDetailRowStyle}>
          <Text style={styles.note}>{toggle}</Text>
          <Switch
            {...getSwitchAppearance()}
            accessibilityLabel={toggle}
            value={remember}
            disabled={disabled || selected === undefined || state.blocked}
            onValueChange={(value) => onChange({ source, choice: selected, remember: value })}
          />
        </View>
      ) : null}
      {canRemember && remember && account && selected !== preset ? (
        <EntryDetailCaption>{Copy.confirmRule}</EntryDetailCaption>
      ) : null}
    </View>
  );
}
