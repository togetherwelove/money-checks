import { useMemo, useState } from "react";
import { AssetLinkCopy as Link } from "../../constants/assetLink";
import { AssetConfig } from "../../constants/assets";
import { PaymentAssetCopy as Copy } from "../../constants/paymentAssets";
import { bankSources } from "../../constants/paymentBanks";
import {
  isPaymentSource,
  PaymentSources,
  type PaymentSource,
} from "../../constants/paymentNotifications";
import { useAssetLinkOptions } from "../../hooks/useAssetLinkOptions";
import { resolveDisplayCurrency } from "../../lib/currencyPreference";
import { showNativeToast } from "../../lib/nativeToast";
import { paymentAssetName, paymentCashAssets } from "../../lib/payments/paymentAssets";
import type { LedgerEntryType } from "../../types/ledger";
import type { PaymentAssetSettings } from "../../types/paymentAsset";
import type { MenuAction } from "../AppMenu";
import { PaymentAssetMenu, PaymentMenu } from "../assets/PaymentAssetMenu";
import { SettingsActionRow } from "./SettingsActionRow";
import { SettingsGroup } from "./SettingsGroup";
import { SettingsRow } from "./SettingsRow";
import { SettingsValueRow } from "./SettingsValueRow";

const sources = Object.keys(PaymentSources).filter(isPaymentSource);
const directions = ["expense", "income"] as const;

export function PaymentAssetSettingsGroup({
  settings,
  received,
}: {
  settings: PaymentAssetSettings;
  received?: Partial<Record<PaymentSource, number>>;
}) {
  const { userId, bookId, rules, change } = settings;
  const ordered = useMemo(
    () =>
      [...sources].sort(
        (a, b) =>
          Number(Boolean(rules?.[b])) - Number(Boolean(rules?.[a])) ||
          (received?.[b] ?? 0) - (received?.[a] ?? 0),
      ),
    [received, rules],
  );
  // A new notification must not switch the app underneath an open account menu.
  const [app, setPicked] = useState<PaymentSource | undefined>(() =>
    ordered.find((source) => rules?.[source] || received?.[source]),
  );
  const supported = resolveDisplayCurrency() === AssetConfig.currency;
  const { portfolio, loading, error, retry } = useAssetLinkOptions(bookId, supported, "balances");
  if (loading) return null;
  const cash = paymentCashAssets(portfolio.assets, userId, bookId);
  if (error)
    return (
      <SettingsGroup title={Copy.title} description={Link.loadError}>
        <SettingsActionRow
          label={Link.retry}
          leadingIcon="refresh-cw"
          trailingIcon={null}
          onPress={retry}
        />
      </SettingsGroup>
    );
  if (!cash.length && !Object.keys(rules ?? {}).length) return null;
  if (!supported)
    return (
      <SettingsGroup title={Copy.title}>
        <SettingsRow label={Link.currency} />
      </SettingsGroup>
    );
  const name = app ? PaymentSources[app][0] : Copy.selectApp;
  const apps: MenuAction[] = ordered.map((source) => {
    const details: string[] = [];
    for (const type of directions) {
      const id = rules?.[source]?.[type];
      if (id === undefined) continue;
      const account = cash.find((asset) => asset.id === id);
      const target = account ? paymentAssetName(account) : id ? Link.unavailableShort : Link.none;
      details.push(Copy.hint(Copy.directions[type], target));
    }
    return {
      id: source,
      title: PaymentSources[source][0],
      subtitle: details.join(Copy.separator),
      state: source === app ? "on" : "off",
    };
  });
  const field = (source: PaymentSource, type: LedgerEntryType) => {
    const label = type === "income" ? Link.deposit : Link.withdrawal;
    return (
      <PaymentAssetMenu
        allowAsk
        cash={cash}
        label={label}
        value={rules?.[source]?.[type]}
        onSelect={(id) => {
          if (!change(source, type, id)) showNativeToast(Copy.failed);
        }}
      >
        {(value) => <SettingsValueRow label={label} value={value} indicator="down" />}
      </PaymentAssetMenu>
    );
  };
  return (
    <SettingsGroup title={Copy.title} description={Copy.linkHint}>
      <PaymentMenu
        label={Copy.sourcePicker}
        display={name}
        actions={apps}
        onSelect={(id) => {
          if (isPaymentSource(id)) setPicked(id);
        }}
      >
        <SettingsValueRow label={Copy.sourcePicker} value={name} indicator="down" />
      </PaymentMenu>
      {app && field(app, "expense")}
      {app &&
        (Object.hasOwn(bankSources, app) || rules?.[app]?.income !== undefined) &&
        field(app, "income")}
    </SettingsGroup>
  );
}
