import { SettingsEmailRow } from "../components/accountScreen/SettingsEmailRow";
import { SettingsActionRow } from "../components/appSettings/SettingsActionRow";
import { SettingsPage } from "../components/appSettings/SettingsPage";
import { TextLinkButton } from "../components/TextLinkButton";
import { IconActionButton } from "../components/IconActionButton";
import { AccountDeletionMessages } from "../constants/accountDeletion";
import { SettingsGroup } from "../components/appSettings/SettingsGroup";
import { SettingsRow } from "../components/appSettings/SettingsRow";
import { SettingsValueRow } from "../components/appSettings/SettingsValueRow";
import { ChatGptCopy } from "../constants/chatGptConnection";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../constants/settingsGroupStyles";
import { useAppTheme } from "../hooks/useAppTheme";
import { type ReactNode, useEffect, useState } from "react";
import { Alert, Keyboard, StyleSheet, Text, View } from "react-native";

import { AdTrackingPermissionCard } from "../components/accountScreen/AdTrackingPermissionCard";
import { DeleteAccountModal } from "../components/accountScreen/DeleteAccountModal";
import { showDeleteSubscriptionWarning } from "../components/accountScreen/showDeleteSubscriptionWarning";
import { SettingsInput } from "../components/appSettings/SettingsInput";
import { AppMessages } from "../constants/messages";
import {
  SubscriptionMessages,
  type SubscriptionTier,
  type SubscriptionBilling,
  SubscriptionTiers,
} from "../constants/subscription";
import { getBrandPlusTextStyle } from "../constants/uiStyles";
import type { BusyTaskTracker } from "../hooks/ledgerScreenState/types";
import type { AdTrackingPermissionState } from "../lib/ads/trackingTransparency";
import { isApplePrivateRelayEmail } from "../lib/auth/applePrivateRelayEmail";
import { signOutFromApp } from "../lib/auth/signOut";
import { showNativeToast } from "../lib/nativeToast";
import { fetchOwnProfileDisplayName, updateOwnProfileDisplayName } from "../lib/profiles";
import { isValidDisplayName, normalizeDisplayNameCandidate } from "../utils/displayName";

type AccountScreenProps = {
  accountProviderLabel: string;
  adTrackingPermissionState: AdTrackingPermissionState;
  chatGptStatus: string;
  email: string;
  fallbackDisplayName: string;
  onOpenAdTrackingSettings: () => void;
  onOpenChatGpt: () => void;
  onOpenSubscriptionManagement: () => Promise<void>;
  onRequestAdTrackingPermission: () => void;
  onRestorePurchases: () => Promise<void>;
  screenTitle: ReactNode;
  showAdTrackingPermissionCard: boolean;
  subscriptionTier: SubscriptionTier;
  billing: SubscriptionBilling;
  trackBlockingTask: BusyTaskTracker;
  userId: string;
};

export function AccountScreen({
  accountProviderLabel,
  adTrackingPermissionState,
  chatGptStatus,
  email,
  fallbackDisplayName,
  onOpenAdTrackingSettings,
  onOpenChatGpt,
  onOpenSubscriptionManagement,
  onRequestAdTrackingPermission,
  onRestorePurchases,
  screenTitle,
  showAdTrackingPermissionCard,
  subscriptionTier,
  billing,
  trackBlockingTask,
  userId,
}: AccountScreenProps) {
  useAppTheme();
  const group = getSettingsGroupStyles();
  const [displayName, setDisplayName] = useState(fallbackDisplayName);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isSavingDisplayName, setIsSavingDisplayName] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      try {
        const nextDisplayName = await fetchOwnProfileDisplayName(userId);
        const normalizedDisplayName = normalizeDisplayNameCandidate(nextDisplayName);
        if (isMounted && normalizedDisplayName) {
          setDisplayName(normalizedDisplayName);
        }
      } catch {
        if (isMounted) {
          setDisplayName(fallbackDisplayName);
        }
      }
    };

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, [fallbackDisplayName, userId]);

  const handleSaveDisplayName = async () => {
    if (isSavingDisplayName) {
      return;
    }

    if (!isValidDisplayName(displayName)) {
      showNativeToast(AppMessages.accountNicknameRequiredError);
      return;
    }

    setIsSavingDisplayName(true);

    try {
      const savedDisplayName = await trackBlockingTask(() =>
        updateOwnProfileDisplayName(userId, displayName),
      );
      setDisplayName(savedDisplayName || fallbackDisplayName);
      showNativeToast(AppMessages.accountNicknameSuccess);
      Keyboard.dismiss();
    } catch {
      showNativeToast(AppMessages.accountNicknameError);
    } finally {
      setIsSavingDisplayName(false);
    }
  };

  const handlePressSaveDisplayName = () => {
    void handleSaveDisplayName();
  };

  const handleConfirmSignOut = () => {
    Alert.alert(AppMessages.authSignOutConfirmTitle, AppMessages.authSignOutConfirmMessage, [
      {
        style: "cancel",
        text: AppMessages.authSignOutCancel,
      },
      {
        onPress: () => {
          void signOutFromApp();
        },
        style: "destructive",
        text: AppMessages.authSignOut,
      },
    ]);
  };

  const handleRestorePurchases = () => {
    void onRestorePurchases();
  };

  const handleOpenSubscriptionManagement = () => {
    void onOpenSubscriptionManagement();
  };

  const handleOpenDeleteFlow = () => {
    if (billing === "renewing" || billing === "account" || billing === "unverified") {
      showDeleteSubscriptionWarning(
        handleOpenSubscriptionManagement,
        () => setIsDeleteModalOpen(true),
        billing === "renewing",
      );
      return;
    }

    setIsDeleteModalOpen(true);
  };

  return (
    <>
      <SettingsPage screenTitle={screenTitle}>
        <SettingsGroup>
          <SettingsEmailRow
            label={AppMessages.accountEmail}
            email={email}
            badge={
              isApplePrivateRelayEmail(email)
                ? AppMessages.accountEmailApplePrivateRelayLabel
                : undefined
            }
          />
          <SettingsRow label={AppMessages.accountProvider} trailing={accountProviderLabel} />
          <SettingsRow
            labelAccessory={
              <IconActionButton
                accessibilityLabel={SubscriptionMessages.restoreAction}
                icon="refresh-cw"
                onPress={handleRestorePurchases}
                size="compact"
              />
            }
            label={SubscriptionMessages.statusLabel}
            trailing={
              subscriptionTier === SubscriptionTiers.plus ? (
                <Text style={group.value}>
                  <Text style={getBrandPlusTextStyle()}>{SubscriptionMessages.heroBrandPlus}</Text>{" "}
                  {billing === "permanent"
                    ? SubscriptionMessages.permanentLabel
                    : SubscriptionMessages.activePlanLabel}
                </Text>
              ) : billing === "unverified" ? (
                SubscriptionMessages.unverifiedLabel
              ) : (
                SubscriptionMessages.freePlanLabel
              )
            }
          />
          {billing === "renewing" || billing === "ending" ? (
            <SettingsRow
              label={SubscriptionMessages.manageAction}
              onPress={handleOpenSubscriptionManagement}
            />
          ) : null}
          <SettingsValueRow
            label={ChatGptCopy.title}
            value={chatGptStatus}
            accessibilityLabel={ChatGptCopy.title}
            accessibilityValue={{ text: chatGptStatus }}
            indicator="right"
            onPress={onOpenChatGpt}
          />
        </SettingsGroup>
        <SettingsInput
          title={AppMessages.accountNicknameTitle}
          autoCapitalize="words"
          autoComplete="nickname"
          editable={!isSavingDisplayName}
          onChangeText={setDisplayName}
          onSubmitEditing={handlePressSaveDisplayName}
          placeholder={fallbackDisplayName || AppMessages.accountNicknamePlaceholder}
          value={displayName}
        />
        {showAdTrackingPermissionCard ? (
          <AdTrackingPermissionCard
            onOpenSettings={onOpenAdTrackingSettings}
            onRequestPermission={onRequestAdTrackingPermission}
            permissionState={adTrackingPermissionState}
          />
        ) : null}
        <View style={styles.accountActions}>
          <SettingsGroup>
            <SettingsActionRow
              label={AppMessages.authSignOut}
              leadingIcon="log-out"
              trailingIcon={null}
              onPress={handleConfirmSignOut}
            />
          </SettingsGroup>
          <View style={styles.deleteAction}>
            <TextLinkButton
              label={AccountDeletionMessages.deleteAction}
              onPress={handleOpenDeleteFlow}
              tone="destructive"
            />
          </View>
        </View>
      </SettingsPage>
      <DeleteAccountModal isOpen={isDeleteModalOpen} onClose={() => setIsDeleteModalOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  accountActions: { gap: SettingsGroupDesign.titleGap },
  deleteAction: {
    alignSelf: "flex-end",
    paddingHorizontal: SettingsGroupDesign.horizontalPadding,
  },
});
