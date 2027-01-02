import { Alert, Linking } from "react-native";
import { ActionButton } from "../components/ActionButton";
import { PaymentAssetSettingsGroup } from "../components/appSettings/PaymentAssetSettingsGroup";
import { SettingsActionRow } from "../components/appSettings/SettingsActionRow";
import { SettingsGroup } from "../components/appSettings/SettingsGroup";
import { SettingsPage } from "../components/appSettings/SettingsPage";
import { SettingsRow } from "../components/appSettings/SettingsRow";
import { PaymentCopy as Copy } from "../constants/paymentCopy";
import {
  PaymentConfig,
  PaymentSources,
  paymentShortcutURL,
  isPaymentSource,
} from "../constants/paymentNotifications";
import { ReadingTextProps } from "../constants/textLayout";
import type { PaymentNotificationSettings } from "../hooks/usePaymentNotifications";
import { openExternalLink } from "../lib/openExternalLink";
import { formatRelativeTime } from "../utils/relativeTime";

const appNames = Object.values(PaymentSources)
  .map(([name]) => name)
  .join(", ");

function ReceiptStatus({ settings }: { settings: PaymentNotificationSettings }) {
  const receipts = Object.entries(settings.lastReceived ?? {}).sort((a, b) => b[1] - a[1]);
  return (
    <SettingsGroup
      title={Copy.last}
      description={
        settings.lastUnsupported
          ? Copy.unreadable
          : settings.canReopen
            ? Copy.recentHelp
            : undefined
      }
    >
      {receipts.length ? (
        receipts.map(
          ([source, received]) =>
            isPaymentSource(source) && (
              <SettingsRow
                key={source}
                label={PaymentSources[source][0]}
                description={
                  formatRelativeTime(new Date(received).toISOString()) +
                  (settings.lastExcluded?.[source] === received ? "\n" + Copy.excluded : "")
                }
                accessibilityLabel={
                  settings.recent[source]
                    ? PaymentSources[source][0] + ", " + Copy.review
                    : undefined
                }
                trailing={settings.recent[source] ? Copy.review : undefined}
                onPress={settings.recent[source]}
              />
            ),
        )
      ) : (
        <SettingsRow label={Copy.waiting} labelProps={ReadingTextProps} />
      )}
    </SettingsGroup>
  );
}

export function PaymentNotificationsScreen({
  settings,
}: {
  settings: PaymentNotificationSettings;
}) {
  const { enabled, wrongBook, connect, disconnect, failed, retry, bookName, authoring } = settings;
  const template = paymentShortcutURL;
  const askPermission = settings.permissionState === "default";
  return (
    <SettingsPage>
      {failed && (
        <SettingsGroup description={Copy.failed}>
          <SettingsActionRow
            label={Copy.retry}
            leadingIcon="refresh-cw"
            trailingIcon={null}
            onPress={retry}
          />
        </SettingsGroup>
      )}
      {wrongBook ? (
        <SettingsGroup>
          <SettingsRow label={Copy.wrongBook} labelProps={ReadingTextProps} />
        </SettingsGroup>
      ) : (
        <>
          <SettingsGroup
            description={settings.permissionState === "granted" ? Copy.alertHelp : Copy.alertOff}
          >
            <SettingsActionRow
              label={askPermission ? Copy.alertPermission : Copy.alertSettings}
              leadingIcon="bell"
              trailingIcon={askPermission ? null : "external-link"}
              onPress={
                askPermission ? settings.requestNotifications : () => void Linking.openSettings()
              }
            />
          </SettingsGroup>
          <SettingsGroup description={enabled ? undefined : Copy.intro}>
            <SettingsRow
              label={Copy.book}
              trailing={bookName}
              description={bookName ? undefined : Copy.noBook}
            />
          </SettingsGroup>
          {enabled ? <ReceiptStatus settings={settings} /> : null}
          {settings.assets ? (
            <PaymentAssetSettingsGroup
              key={settings.assets.bookId}
              settings={settings.assets}
              received={settings.lastReceived}
            />
          ) : null}
          <SettingsGroup title={authoring ? Copy.devGuide : Copy.setup} description={Copy.privacy}>
            {(authoring ? Copy.devInstructions : Copy.steps).map((step, index) => (
              <SettingsRow
                key={step}
                label={String(index + 1) + ". " + step}
                labelProps={ReadingTextProps}
              />
            ))}
          </SettingsGroup>
          {enabled ? (
            <SettingsGroup title={Copy.manage}>
              <SettingsActionRow
                label={Copy.open}
                leadingIcon="settings"
                trailingIcon="external-link"
                onPress={() => openExternalLink(PaymentConfig.shortcutApp, Copy.openFailed)}
              />
              {template ? (
                <SettingsActionRow
                  label={Copy.reinstall}
                  leadingIcon="download"
                  trailingIcon="external-link"
                  onPress={() => openExternalLink(template, Copy.openFailed)}
                />
              ) : null}
            </SettingsGroup>
          ) : (
            <ActionButton
              shape="capsule"
              fullWidth
              size="large"
              variant="primary"
              label={authoring ? Copy.allow : Copy.connect}
              disabled={!bookName || failed}
              onPress={connect}
            />
          )}
          <SettingsGroup title={Copy.apps} description={Copy.conditions}>
            <SettingsRow
              label={appNames}
              labelProps={ReadingTextProps}
              description={Copy.supported}
            />
          </SettingsGroup>
        </>
      )}
      {enabled && (
        <SettingsGroup>
          <SettingsActionRow
            label={Copy.disconnect}
            destructive
            trailingIcon={null}
            onPress={() =>
              Alert.alert(Copy.disconnectTitle, Copy.disconnectNote, [
                { text: Copy.cancel, style: "cancel" },
                { text: Copy.disconnect, style: "destructive", onPress: disconnect },
              ])
            }
          />
        </SettingsGroup>
      )}
    </SettingsPage>
  );
}
