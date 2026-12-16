import { Fragment, type ReactNode } from "react";
import { Linking, Text, View } from "react-native";
import { NotificationThresholdField } from "../components/accountScreen/NotificationThresholdField";
import {
  PreferenceField,
  PreferenceList,
  PreferenceToggle,
  PreferenceValue,
} from "../components/appSettings/PreferenceControls";
import { getSettingsGroupStyles } from "../constants/settingsGroupStyles";
import { useAppTheme } from "../hooks/useAppTheme";
import { NotificationUiCopy } from "../notifications/config/notificationCopy";
import { PushNotificationCopy } from "../notifications/config/pushNotificationCopy";
import type { NotificationPermissionState } from "../lib/notifications/pushNotifications";
import type {
  NotificationEventType,
  NotificationThresholdKey,
  NotificationThresholdPeriod,
} from "../notifications/domain/notificationEvents";
import type { NotificationPreferenceGroup } from "../notifications/preferences/notificationPreferences";

export type NotificationSettingsScreenProps = {
  showNotificationSettings: boolean;
  notificationPermissionLabel: string;
  notificationPermissionState: NotificationPermissionState;
  notificationPreferenceGroups: NotificationPreferenceGroup[];
  notificationStatusMessage: string | null;
  onChangeNotificationThresholdEnabled: (enabled: boolean) => void;
  onChangeNotificationThresholdPeriod: (period: NotificationThresholdPeriod) => void;
  onChangeNotificationThreshold: (key: NotificationThresholdKey, value: string) => void;
  onRequestNotificationPermission: () => Promise<boolean>;
  onToggleNotificationPreference: (
    eventTypes: NotificationEventType | readonly NotificationEventType[],
    enabled: boolean,
  ) => void;
  screenTitle: ReactNode;
};

export function NotificationSettingsScreen(props: NotificationSettingsScreenProps) {
  useAppTheme();
  const { notificationPermissionState: permission, showNotificationSettings, screenTitle } = props;
  const styles = getSettingsGroupStyles();

  if (!showNotificationSettings) {
    return (
      <PreferenceList screenTitle={screenTitle}>
        <PreferenceField description={props.notificationStatusMessage ?? undefined}>
          <View style={styles.singleLineField}>
            <Text style={styles.description}>{PushNotificationCopy.permissionUnsupported}</Text>
          </View>
        </PreferenceField>
      </PreferenceList>
    );
  }

  const openPermission = () => {
    if (permission === "default") void props.onRequestNotificationPermission();
    else void Linking.openSettings();
  };

  return (
    <PreferenceList screenTitle={screenTitle}>
      <PreferenceValue
        label={NotificationUiCopy.permissionSectionTitle}
        value={props.notificationPermissionLabel}
        description={props.notificationStatusMessage ?? undefined}
        onPress={permission === "granted" ? undefined : openPermission}
      />
      {props.notificationPreferenceGroups.map(({ id, items, thresholdSettings }) => (
        <Fragment key={id}>
          {thresholdSettings ? (
            <PreferenceField>
              <View style={styles.singleLineField}>
                <NotificationThresholdField
                  settings={thresholdSettings}
                  onChangePeriod={props.onChangeNotificationThresholdPeriod}
                  onChangeValue={(value) =>
                    props.onChangeNotificationThreshold(thresholdSettings.selectedKey, value)
                  }
                  onToggleEnabled={props.onChangeNotificationThresholdEnabled}
                />
              </View>
            </PreferenceField>
          ) : null}
          {items.map((item) => (
            <PreferenceToggle
              key={item.type}
              label={item.label}
              description={item.helpMessage}
              value={item.enabled}
              onChange={(enabled) =>
                props.onToggleNotificationPreference(item.eventTypes ?? item.type, enabled)
              }
            />
          ))}
        </Fragment>
      ))}
    </PreferenceList>
  );
}
