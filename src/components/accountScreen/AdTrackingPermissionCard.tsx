import { AdTrackingPermissionCopy as Copy } from "../../constants/ads";
import type { AdTrackingPermissionState } from "../../lib/ads/trackingTransparency";
import { ActionButton } from "../ActionButton";
import { SettingsGroup } from "../appSettings/SettingsGroup";
import { SettingsRow } from "../appSettings/SettingsRow";

type AdTrackingPermissionCardProps = {
  onOpenSettings: () => void;
  onRequestPermission: () => void;
  permissionState: AdTrackingPermissionState;
};

export function AdTrackingPermissionCard({
  onOpenSettings,
  onRequestPermission,
  permissionState,
}: AdTrackingPermissionCardProps) {
  const action =
    permissionState === "not-determined" ? (
      <ActionButton
        label={Copy.request}
        onPress={onRequestPermission}
        size="inline"
        variant="primary"
      />
    ) : permissionState === "denied" ? (
      <ActionButton
        label={Copy.settings}
        onPress={onOpenSettings}
        size="inline"
        variant="secondary"
      />
    ) : null;

  return (
    <SettingsGroup>
      <SettingsRow
        label={Copy.title}
        description={Copy.status[permissionState]}
        trailing={action}
      />
    </SettingsGroup>
  );
}
