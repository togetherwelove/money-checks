import { getAppNavigationTheme } from "./lib/navigationTheme";
import { createThemeValue, observeSystemTheme } from "./lib/appTheme";
import { useAppTheme } from "./hooks/useAppTheme";
import { addFrequentEntry } from "./lib/frequentEntries";
import { appStorage as frequentEntryStorage } from "./lib/appStorage";
import { FrequentEntryCopy } from "./constants/frequentEntries";
import { LedgerClipboardSuggestion } from "./components/LedgerClipboardSuggestion";
import { EntryComposerCopy } from "./constants/entryComposer";
import { useTrackedTask } from "./hooks/useTrackedTask";
import {
  isLedgerEditConflict,
  resolveLedgerSaveErrorMessage,
  isMissingInstallmentTransactionMigration,
} from "./lib/ledgerEntryErrors";
import { fetchLatestLedgerEntry, fetchLedgerEntriesSummary } from "./lib/ledgerEntries";
import { verifyPaymentAssets } from "./lib/personalAssets";
import { createEntrySaveSideEffects } from "./lib/notifications/entrySaveSideEffects";
import { useInitialNotificationPermission } from "./hooks/useInitialNotificationPermission";
import { useAppNotificationRouting } from "./hooks/useAppNotificationRouting";
import { useManagedAds } from "./hooks/useManagedAds";
import { usePaymentNotifications } from "./hooks/usePaymentNotifications";
import { clearPaymentConnection } from "./lib/payments/paymentBridge";
import { useEntryClipboard } from "./hooks/useEntryClipboard";
import { useEntryEditRequest } from "./hooks/useEntryEditRequest";
import { GuestApp } from "./app/GuestApp";
import { useGuestEntryRequest } from "./hooks/useGuestEntryRequest";
import { useResumeGuestEntry } from "./hooks/useResumeGuestEntry";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import type { Session } from "@supabase/supabase-js";
import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Keyboard, StatusBar, StyleSheet, View } from "react-native";
import { RootSiblingParent } from "react-native-root-siblings";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { AppWindowProvider } from "./contexts/AppWindow";
import { AdaptivePage } from "./components/AdaptivePage";
import { navigateToSingleInstanceStackScreen } from "./app/navigateToStackScreen";
import { useSheetTransition } from "./hooks/useSheetTransition";
import { LedgerBooksScreen } from "./screens/LedgerBooksScreen";

import { SignedInStackNavigator } from "./app/SignedInStackNavigator";
import { useEntryMembers } from "./hooks/useEntryMembers";
import {
  type SignedInStackScreen,
  type SignedInStackParamList,
  isHomeSheetScreen,
  isSignedInStackScreen,
} from "./app/signedInNavigation";
import { AppNativeHeaderTitle } from "./components/AppNativeHeaderTitle";
import { BlockingOverlay } from "./components/BlockingOverlay";
import { LedgerBookManagementSheet } from "./components/LedgerBookManagementSheet";
import { OnboardingTransitionScreen } from "./components/OnboardingTransitionScreen";
import { SessionLoadingScreen } from "./components/SessionLoadingScreen";
import { StartupErrorScreen } from "./components/StartupErrorScreen";
import { AnnualReportRangePickerModal } from "./components/annualReport/AnnualReportRangePickerModal";
import { EntryComposer, type EntryComposerHandle } from "./components/entryComposer/EntryComposer";
import { ScreenTutorial } from "./components/tutorial/ScreenTutorial";
import { FirstEntryHint } from "./components/tutorial/FirstEntryHint";
import { hasSeenTutorial, isTutorialRoute } from "./lib/screenTutorial";
import { confirmInstallmentPrepayment } from "./components/installmentPrepaymentAlert";
import { AdInterstitialPlacement } from "./constants/ads";
import { getAppColors } from "./constants/colors";
import { EmailAuthCopy } from "./constants/emailAuth";
import { EntryRegistrationCopy } from "./constants/entryRegistration";
import { FooterTabBarUi } from "./constants/menu";
import { AppMessages } from "./constants/messages";
import { SubscriptionMessages, SubscriptionTiers } from "./constants/subscription";
import { SupportMessages, type SupportPackageIdentifier } from "./constants/support";
import { BottomContentInsetContext } from "./contexts/BottomContentInsetContext";
import { AppPromotionsContext } from "./contexts/AppPromotions";
import { AppGuidesContext } from "./contexts/AppGuides";
import { offlineGuides } from "./lib/operations/guides";
import type { CampaignSession } from "./lib/operations/campaignSession";
import type { Operations } from "./lib/operations/snapshot";
import { ExpenseTextColorProvider } from "./contexts/ExpenseTextColorContext";
import { useAnnualLedgerReportAction } from "./hooks/useAnnualLedgerReportAction";
import { useAuthOnboarding } from "./hooks/useAuthOnboarding";
import { useCalendarHeatmapSetting } from "./hooks/useCalendarHeatmapSetting";
import { useCalendarSummaryModeSetting } from "./hooks/useCalendarSummaryModeSetting";
import { useAppOperations } from "./hooks/useAppOperations";
import { useLaunchNotice } from "./hooks/useLaunchNotice";
import { useDailyFirstEntryAd } from "./hooks/useDailyFirstEntryAd";
import { useDailyFirstEntryAdNotice } from "./hooks/useDailyFirstEntryAdNotice";
import { useDismissStartupSplash } from "./hooks/useDismissStartupSplash";
import {
  useEntryNotificationReads,
  useLedgerNotificationScreen,
} from "./hooks/useEntryNotificationReads";
import { useGoogleAuthRedirectCompletion } from "./hooks/useGoogleAuthRedirectCompletion";
import { useLedgerNotifications } from "./hooks/useLedgerNotifications";
import { useLedgerScreenState } from "./hooks/useLedgerScreenState";
import { useLedgerWidgetDeepLinks } from "./hooks/useLedgerWidgetDeepLinks";
import { useLedgerWidgetSync } from "./hooks/useLedgerWidgetSync";
import { useNotificationBadges } from "./hooks/useNotificationBadges";
import { usePasswordRecoveryRedirect } from "./hooks/usePasswordRecoveryRedirect";
import { useSubscriptionPlan } from "./hooks/useSubscriptionPlan";
import { useAccountPromotions } from "./hooks/useAccountPromotions";
import { useSupabaseSession } from "./hooks/useSupabaseSession";
import { useSupportPackages } from "./hooks/useSupportPackages";
import { getAppScreenLabel } from "./lib/appScreenLabels";
import { installAppTextDefaults } from "./lib/appTextDefaults";
import { signOutFromApp } from "./lib/auth/signOut";
import { resolveSessionAuthProvider, resolveSessionAuthProviderLabel } from "./lib/authProvider";
import { PrimaryHeaderActions } from "./components/PrimaryHeaderActions";
import { scheduleIdleTask } from "./lib/idleScheduler";
import { logAppError } from "./lib/logAppError";
import { buildAllMenuSections } from "./lib/menuItems";
import { showNativeToast } from "./lib/nativeToast";
import {
  resolveBadgedBookIds,
  resolveHeaderBadgeScreens,
} from "./lib/notifications/notificationBadges";
import { syncOwnProfileDisplayNameIfMissing, updateOwnProfileDisplayName } from "./lib/profiles";
import { openSubscriptionManagement } from "./lib/subscription/openSubscriptionManagement";
import { isSubscriptionPurchaseCancelled } from "./lib/subscription/subscriptionError";
import { AuthScreen } from "./screens/AuthScreen";
import { NicknameSetupScreen } from "./screens/NicknameSetupScreen";
import { PasswordResetScreen } from "./screens/PasswordResetScreen";
import type { LedgerAppScreen } from "./types/app";
import type { LedgerEntry, LedgerEntryDraft } from "./types/ledger";
import type { LedgerEntryDeleteScope } from "./types/ledgerEntryDeletion";
import { toIsoDate } from "./utils/calendar";
import { canSubmitDraft } from "./utils/ledgerEntries";
import { resolveFallbackDisplayName } from "./utils/sessionDisplayName";

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync().catch(() => {
  /* Ignore errors */
});

installAppTextDefaults();

export default function App() {
  const styles = getStyles();
  useEffect(observeSystemTheme, []);
  const colorScheme = useAppTheme();
  useGoogleAuthRedirectCompletion();
  const { settings, campaignSession } = useAppOperations();
  const guestEntry = useGuestEntryRequest();
  const [authEntry, setAuthEntry] = useState<{ email: string | null } | null>(null);
  const [guestSelectedDate, setGuestSelectedDate] = useState(
    () => guestEntry.date ?? toIsoDate(new Date()),
  );
  const recovery = usePasswordRecoveryRedirect();
  const { errorMessage, isLoading, session, retry } = useSupabaseSession();
  const promotions = useMemo(
    () =>
      !session && !isLoading && settings
        ? campaignSession.select(settings.campaigns, "guest", false)
        : undefined,
    [campaignSession, settings, session, isLoading],
  );
  const launchNotice = useLaunchNotice(promotions, campaignSession);
  useEffect(() => {
    if (isLoading || session || errorMessage) return;
    try {
      clearPaymentConnection();
    } catch {
      // A later sign-in rechecks ownership before reading any pending notification.
    }
  }, [isLoading, session, errorMessage]);
  const previousUserId = useRef<string | null>(null);
  useEffect(() => {
    if (session) setAuthEntry(null);
    if (previousUserId.current && !session && !isLoading) {
      guestEntry.clear();
      setGuestSelectedDate(toIsoDate(new Date()));
    }
    previousUserId.current = session?.user.id ?? null;
  }, [session, isLoading, guestEntry.clear]);
  const closeAuth = () => {
    guestEntry.clear();
    setAuthEntry(null);
  };
  const returnToLogin = (email: string) => {
    if (recovery.start?.link) guestEntry.clear();
    recovery.close();
    setAuthEntry({ email });
  };

  const onSignedOutLayout = useDismissStartupSplash(!isLoading && (!session || !!recovery.start));

  return (
    <AppWindowProvider>
      <View style={styles.gestureRoot}>
        <RootSiblingParent>
          <AppGuidesContext.Provider value={settings?.cache?.guides ?? offlineGuides}>
            {isLoading ? (
              <SignedOutAppShell>
                <SessionLoadingScreen />
              </SignedOutAppShell>
            ) : errorMessage ? (
              <SignedOutAppShell key="session-error" onLayout={onSignedOutLayout}>
                <AppPromotionsContext.Provider
                  value={settings && campaignSession.select(settings.campaigns, undefined, true)}
                >
                  <StartupErrorScreen message={errorMessage} onRetry={retry} />
                </AppPromotionsContext.Provider>
              </SignedOutAppShell>
            ) : recovery.start ? (
              <SignedOutAppShell key="password-recovery" onLayout={onSignedOutLayout}>
                <PasswordResetScreen
                  initialEmail={recovery.start.email}
                  link={recovery.start.link}
                  signedIn={!!session}
                  onClose={session ? recovery.close : returnToLogin}
                  onComplete={async (email) => {
                    if (session) await signOutFromApp("local");
                    returnToLogin(email);
                    showNativeToast(EmailAuthCopy.passwordReset.updateSuccess);
                  }}
                />
              </SignedOutAppShell>
            ) : !session ? (
              authEntry ? (
                <SignedOutAppShell key="authentication" onLayout={onSignedOutLayout}>
                  <AuthScreen
                    initialEmail={authEntry.email}
                    initialErrorMessage={errorMessage}
                    onClose={closeAuth}
                    onPasswordReset={recovery.open}
                  />
                </SignedOutAppShell>
              ) : (
                <View style={styles.container} onLayout={onSignedOutLayout}>
                  <StatusBar barStyle={colorScheme === "dark" ? "light-content" : "dark-content"} />
                  <SafeAreaView edges={["left", "right"]} style={styles.bodySafeArea}>
                    <AppPromotionsContext.Provider value={promotions}>
                      <GuestApp
                        launchNotice={launchNotice}
                        selectedDate={guestSelectedDate}
                        onSelectDate={setGuestSelectedDate}
                        onLogin={() => {
                          guestEntry.clear();
                          setAuthEntry({ email: null });
                        }}
                        onRegister={() => {
                          guestEntry.request(guestSelectedDate);
                          setAuthEntry({ email: null });
                        }}
                      />
                    </AppPromotionsContext.Provider>
                  </SafeAreaView>
                </View>
              )
            ) : (
              <ExpenseTextColorProvider>
                <SignedInApp
                  key={session.user.id}
                  operations={settings}
                  campaignSession={campaignSession}
                  session={session}
                  guestEntryDate={guestEntry.date}
                  onConsumeGuestEntry={guestEntry.clear}
                />
              </ExpenseTextColorProvider>
            )}
          </AppGuidesContext.Provider>
        </RootSiblingParent>
      </View>
    </AppWindowProvider>
  );
}

function SignedOutAppShell({
  children,
  onLayout,
}: {
  children: React.ReactNode;
  onLayout?: () => void;
}) {
  const styles = getStyles();
  const colorScheme = useAppTheme();
  return (
    <View onLayout={onLayout} style={styles.container}>
      <StatusBar barStyle={colorScheme === "dark" ? "light-content" : "dark-content"} />
      <SafeAreaView edges={["top"]} style={styles.signedOutSafeArea} />
      <SafeAreaView edges={["left", "right", "bottom"]} style={styles.signedOutBodySafeArea}>
        <AdaptivePage size="form">{children}</AdaptivePage>
      </SafeAreaView>
    </View>
  );
}

function SignedInApp({
  operations,
  campaignSession,
  session,
  guestEntryDate,
  onConsumeGuestEntry,
}: {
  operations?: Operations;
  campaignSession: CampaignSession;
  session: Session;
  guestEntryDate: string | null;
  onConsumeGuestEntry: () => void;
}) {
  const styles = getStyles();
  const colorScheme = useAppTheme();
  const { bottom } = useSafeAreaInsets();
  const navigationRef = useRef(createNavigationContainerRef<SignedInStackParamList>()).current;
  const reportCategoryRequestId = useRef(0);
  const [isNavigationMounted, setIsNavigationMounted] = useState(false);
  const [currentScreen, setCurrentScreen] = useState<LedgerAppScreen>("calendar");
  const [deferSearchGuide, setDeferSearchGuide] = useState(false);
  useEffect(() => {
    if (!deferSearchGuide) return;
    const listener = Keyboard.addListener("keyboardDidHide", () => setDeferSearchGuide(false));
    return () => listener.remove();
  }, [deferSearchGuide]);
  const ledgerManagementSheet = useSheetTransition();
  const isLedgerManagementOpen = ledgerManagementSheet.isOpen;
  const setIsLedgerManagementOpen = ledgerManagementSheet.setOpen;
  const [footerHeight, setFooterHeight] = useState(0);
  const [isNicknameScreenReady, setIsNicknameScreenReady] = useState(false);
  const { taskCount: blockingTaskCount, trackTask: trackBlockingTask } = useTrackedTask();
  const authProvider = resolveSessionAuthProvider(session);
  const metadataDisplayName = resolveFallbackDisplayName(
    session.user.user_metadata,
    session.user.email,
  );
  const fallbackDisplayName = metadataDisplayName || (authProvider === "apple" ? "사용자" : "");
  const accountProviderLabel = resolveSessionAuthProviderLabel(session);
  const notifications = useLedgerNotifications(session.user.id);
  const calendarSummaryModeSetting = useCalendarSummaryModeSetting();
  const subscription = useSubscriptionPlan(session.user.id);
  const { chatGpt, promotions, launchNotice } = useAccountPromotions({
    userId: session.user.id,
    screen: currentScreen,
    subscription,
    campaigns: operations?.campaigns,
    campaignSession,
  });
  const calendarHeatmapSetting = useCalendarHeatmapSetting(subscription.isPlusActive);
  const isFree = subscription.billing === "none";
  const {
    adTrackingPermissionState,
    hasSettledInitialAdTrackingPermission,
    active: activeAds,
    available: availableAds,
    presentAd,
    showAdTrackingPermissionCard,
    handleRequestAdTrackingPermission,
    handleOpenAdTrackingSettings,
  } = useManagedAds(isFree, subscription.isLoading, operations?.ads);
  const showFirstEntryAd = !!activeAds?.[AdInterstitialPlacement.dailyFirstEntrySave];
  const supportPackages = useSupportPackages(session.user.id, currentScreen === "support");
  const handleReadOnlyEditBlocked = useCallback(() => {
    showNativeToast(AppMessages.accountPlanReadOnly);
  }, []);
  const ledgerState = useLedgerScreenState(session, {
    isChartVisible: currentScreen === "charts",
    calendarSummaryBaseDay: calendarSummaryModeSetting.calendarSummaryBaseDay,
    calendarSummaryMode: calendarSummaryModeSetting.calendarSummaryMode,
    onReadOnlyEditBlocked: handleReadOnlyEditBlocked,
    subscriptionTier: subscription.currentTier,
  });
  const composerKey = ledgerState.activeBook?.id ?? "no-book";
  const entryComposerRef = useRef<EntryComposerHandle>(null);
  const composerSheet = useSheetTransition(composerKey);
  const isComposerVisible = composerSheet.isOpen;
  const entryMembers = useEntryMembers(
    ledgerState.activeBook?.id ?? null,
    session.user.id,
    isComposerVisible || currentScreen === "all-entries",
  );
  const setIsComposerVisible = composerSheet.setOpen;
  const isLedgerSheetPresented = composerSheet.isPresented || ledgerManagementSheet.isPresented;
  const notificationBadges = useNotificationBadges(session.user.id);
  useLedgerWidgetSync(ledgerState.activeBook?.id ?? null, ledgerState.entries);
  const annualReport = useAnnualLedgerReportAction({
    activeBook: ledgerState.activeBook,
    onBeforeDownloadReport: () => presentAd(AdInterstitialPlacement.annualReportDownload),
    visibleMonth: ledgerState.visibleMonth,
  });
  const authOnboarding = useAuthOnboarding({
    fallbackDisplayName,
    userId: session.user.id,
  });
  const onSignedInLayout = useDismissStartupSplash(
    !authOnboarding.isLoading && (authOnboarding.step !== "nickname" || isNicknameScreenReady),
  );
  const isSignedInNavigationReady =
    !authOnboarding.isLoading &&
    !authOnboarding.errorMessage &&
    authOnboarding.step === null &&
    !subscription.isLoading &&
    !ledgerState.isBusy;
  const isSignedInInteractionReady = isSignedInNavigationReady && !ledgerState.isLoading;
  const { isLoadingEntryForEdit, loadEntryForEdit } = useEntryEditRequest(
    ledgerState.isReadOnlyDueToPlanLimit || isLedgerSheetPresented
      ? undefined
      : ledgerState.activeBook?.id,
    currentScreen,
    isSignedInInteractionReady,
  );
  const hasBlockingTask = blockingTaskCount > 0 || isLoadingEntryForEdit;
  const notificationScreen = useLedgerNotificationScreen(
    isSignedInInteractionReady && isNavigationMounted && !guestEntryDate,
    currentScreen,
    composerSheet,
    ledgerManagementSheet,
  );
  const markEntryNotificationsRead = useEntryNotificationReads(
    notificationScreen === "calendar",
    ledgerState,
    notificationBadges.refresh,
  );

  useEffect(() => {
    if (authProvider !== "apple" || metadataDisplayName) {
      return;
    }

    void syncOwnProfileDisplayNameIfMissing(session.user.id, "사용자").catch((error) => {
      logAppError("App", error, {
        step: "sync_apple_default_display_name",
        userId: session.user.id,
      });
    });
  }, [authProvider, metadataDisplayName, session.user.id]);

  const syncCurrentRouteState = useCallback(() => {
    if (!navigationRef.isReady()) {
      return;
    }

    const activeRoute = navigationRef.getCurrentRoute();
    const activeRouteName = isSignedInStackScreen(activeRoute?.name)
      ? activeRoute.name
      : "calendar";
    setCurrentScreen(activeRouteName);
    if (activeRouteName !== "all-entries") setDeferSearchGuide(false);
  }, [navigationRef]);

  const returnToCalendarRoot = useCallback(() => {
    if (!navigationRef.isReady()) {
      return;
    }

    navigateToSingleInstanceStackScreen(navigationRef, "calendar");
  }, [navigationRef]);

  const navigateToStackScreen = useCallback(
    (screen: Exclude<LedgerAppScreen, "calendar" | "entry">) => {
      if (!navigationRef.isReady()) {
        return;
      }

      navigateToSingleInstanceStackScreen(navigationRef, screen);
    },
    [navigationRef],
  );

  const navigateToEntryFromCalendar = useCallback(() => {
    setIsComposerVisible(true);
  }, [setIsComposerVisible]);

  const entrySaveInProgress = useRef(false);

  const handleOpenSubscription = useCallback(() => {
    navigateToStackScreen("subscription");
  }, [navigateToStackScreen]);

  const {
    clipboardSuggestionDraft,
    handleOpenEntryFromCalendar,
    handleDismissClipboardSuggestion,
    handleApplyClipboardSuggestion,
    handleOpenClipboardImportFromWidget,
  } = useEntryClipboard({
    ledgerState,
    userId: session.user.id,
    isSignedInInteractionReady: isSignedInInteractionReady && !guestEntryDate,
    isLedgerSheetPresented,
    entryComposerRef,
    navigateToEntryFromCalendar,
    handleReadOnlyEditBlocked,
    setIsComposerVisible,
  });

  const isReportPickerOpen = Boolean(
    annualReport.periodSelection || annualReport.customRangeDraft?.isOpen,
  );
  useLedgerWidgetDeepLinks({
    enabled: isNavigationMounted,
    deferOpen:
      !isSignedInInteractionReady ||
      ledgerManagementSheet.isPresented ||
      isReportPickerOpen ||
      annualReport.isDownloading ||
      Boolean(guestEntryDate) ||
      hasBlockingTask,
    onOpenClipboardImport: handleOpenClipboardImportFromWidget,
    onOpenEntry: navigateToEntryFromCalendar,
  });

  const headerBadges = useMemo(() => {
    return resolveHeaderBadgeScreens(notificationBadges.snapshot);
  }, [notificationBadges.snapshot]);
  const badgedLedgerBookIds = useMemo(
    () => resolveBadgedBookIds(notificationBadges.snapshot),
    [notificationBadges.snapshot],
  );

  const handleCompleteNicknameOnboarding = async (displayName: string) => {
    try {
      const savedDisplayName = await updateOwnProfileDisplayName(session.user.id, displayName);
      authOnboarding.completeNicknameOnboarding(savedDisplayName || displayName);
      return true;
    } catch (error) {
      logAppError("App", error, {
        step: "complete_nickname_onboarding",
        userId: session.user.id,
      });
      return false;
    }
  };

  const handleSwitchAccountFromNickname = () => {
    Alert.alert("다른 계정으로 로그인할까요?", "로그아웃 후 로그인 화면으로 이동합니다.", [
      {
        style: "cancel",
        text: "취소",
      },
      {
        onPress: () => {
          void signOutFromApp().catch((error) => {
            logAppError("App", error, {
              step: "switch_account_from_nickname_onboarding",
              userId: session.user.id,
            });
            showNativeToast("로그아웃하지 못했어요. 다시 시도해 주세요.");
          });
        },
        style: "destructive",
        text: "다른 계정으로 로그인",
      },
    ]);
  };

  const handlePurchasePlus = async () => {
    try {
      const nextTier = await trackBlockingTask(() => subscription.purchasePlus());
      if (nextTier === SubscriptionTiers.plus) {
        showNativeToast(SubscriptionMessages.purchaseSuccess);
      }
    } catch (error) {
      if (isSubscriptionPurchaseCancelled(error)) {
        return;
      }

      logAppError("App", error, {
        step: "purchase_plus",
        userId: session.user.id,
      });
      showNativeToast(SubscriptionMessages.purchaseError);
    }
  };

  const handlePurchaseSupportPackage = async (identifier: SupportPackageIdentifier) => {
    try {
      await trackBlockingTask(() => supportPackages.purchasePackage(identifier));
      showNativeToast(SupportMessages.purchaseSuccess);
    } catch (error) {
      if (isSubscriptionPurchaseCancelled(error)) {
        return;
      }

      logAppError("App", error, {
        identifier,
        step: "purchase_support_package",
        userId: session.user.id,
      });
      showNativeToast(SupportMessages.purchaseError);
    }
  };

  const handleRestorePurchases = async () => {
    try {
      const nextTier = await trackBlockingTask(() => subscription.restorePurchases());
      showNativeToast(
        nextTier === SubscriptionTiers.plus
          ? SubscriptionMessages.restoreSuccess
          : SubscriptionMessages.inactiveRestoreMessage,
      );
    } catch (error) {
      logAppError("App", error, {
        step: "restore_plus_purchases",
        userId: session.user.id,
      });
      showNativeToast(SubscriptionMessages.restoreError);
    }
  };

  const handleOpenSubscriptionManagement = async () => {
    try {
      await openSubscriptionManagement();
    } catch (error) {
      logAppError("App", error, {
        step: "open_subscription_management",
        userId: session.user.id,
      });
      showNativeToast("구독 관리 화면을 열지 못했어요.");
    }
  };

  const handleBeforeCopyShareCode = () => presentAd(AdInterstitialPlacement.shareCodeCopy);
  const handleBeforeSendJoinRequest = () => presentAd(AdInterstitialPlacement.joinRequestSend);

  const runEntrySaveSideEffects = createEntrySaveSideEffects({
    activeBook: ledgerState.activeBook,
    userId: session.user.id,
    fallbackDisplayName,
    notifications,
  });

  const handleSaveEntry = async (draft: LedgerEntryDraft, sourceEntry?: LedgerEntry) => {
    if (
      entrySaveInProgress.current ||
      !ledgerState.activeBook ||
      ledgerState.isReadOnlyDueToPlanLimit ||
      !canSubmitDraft(draft)
    )
      return false;
    entrySaveInProgress.current = true;
    const currentEntries = ledgerState.entries;
    try {
      const savedEntries = await ledgerState.handleSaveEntry(draft, sourceEntry, {
        preserveCalendarDate: currentScreen === "charts",
      });
      if (savedEntries.length === 0) return false;
      void runEntrySaveSideEffects(
        savedEntries,
        currentEntries,
        sourceEntry ? "update" : "create",
        draft.date,
      );
    } catch (error) {
      logAppError("App", error, {
        step: "save_entry",
      });
      if (sourceEntry && isLedgerEditConflict(error)) {
        void ledgerState.refreshLedger(true);
        try {
          const latest = await fetchLatestLedgerEntry(ledgerState.activeBook.id, sourceEntry.id);
          if (latest) return { latest };
        } catch (refreshError) {
          logAppError("App", refreshError, { step: "reload_conflicting_edit" });
        }
      }
      showNativeToast(resolveLedgerSaveErrorMessage(error));
      return false;
    } finally {
      entrySaveInProgress.current = false;
    }

    // The entry is committed. Ad bookkeeping must never turn it into a failed save.
    if (!sourceEntry) {
      try {
        recordEntrySaved();
      } catch (error) {
        logAppError("AdMob", error, { step: "record_first_entry_save" });
      }
    }
    return true;
  };

  const handleEditEntryFromCalendar = (entry: LedgerEntry) => {
    if (ledgerState.isReadOnlyDueToPlanLimit) {
      handleReadOnlyEditBlocked();
      return;
    }

    setIsComposerVisible(true);
    entryComposerRef.current?.editEntry(entry);
  };

  const handleDuplicateEntry = (entry: LedgerEntry) => {
    if (ledgerState.isReadOnlyDueToPlanLimit) {
      handleReadOnlyEditBlocked();
      return;
    }
    setIsComposerVisible(true);
    entryComposerRef.current?.duplicateEntry(entry);
  };

  const handleEditEntryFromAllEntries = (entry: LedgerEntry) => {
    if (ledgerState.isReadOnlyDueToPlanLimit) {
      handleReadOnlyEditBlocked();
      return;
    }

    loadEntryForEdit(entry, (latest) => {
      if (!entryComposerRef.current) throw new Error(EntryRegistrationCopy.editLoadError);
      setIsComposerVisible(true);
      entryComposerRef.current.editEntry(latest);
    });
  };

  const handlePrepayInstallmentEntry = async (entry: LedgerEntry) => {
    if (ledgerState.isReadOnlyDueToPlanLimit) {
      handleReadOnlyEditBlocked();
      return false;
    }

    try {
      const prepaymentDate = toIsoDate(new Date());
      const preview = await ledgerState.previewInstallmentPrepayment(entry, prepaymentDate);
      if (!preview) {
        showNativeToast(EntryRegistrationCopy.installmentPrepaymentUnavailable);
        return false;
      }

      if (!(await confirmInstallmentPrepayment(preview))) {
        return false;
      }

      const result = await ledgerState.prepayInstallmentEntry(entry, prepaymentDate);
      if (!result) {
        showNativeToast(EntryRegistrationCopy.installmentPrepaymentUnavailable);
        return false;
      }

      showNativeToast(EntryRegistrationCopy.installmentPrepaymentSuccess);
      return true;
    } catch (error) {
      logAppError("App", error, {
        entryId: entry.id,
        installmentGroupId: entry.installmentGroupId,
        step: "prepay_installment_entry",
      });
      showNativeToast(
        isMissingInstallmentTransactionMigration(error)
          ? EntryRegistrationCopy.saveMigrationError
          : EntryRegistrationCopy.installmentPrepaymentError,
      );
      return false;
    }
  };

  const handleDeleteEntryFromCalendar = async (
    entry: LedgerEntry,
    scope: LedgerEntryDeleteScope,
  ) => {
    if (ledgerState.isReadOnlyDueToPlanLimit) {
      handleReadOnlyEditBlocked();
      return false;
    }

    try {
      const deletedEntries = await ledgerState.handleDeleteEntry(entry, scope);
      entryComposerRef.current?.discardDeletedEntry(deletedEntries);
      if (deletedEntries.length === 0) {
        showNativeToast(AppMessages.editorDeleteError);
        return false;
      }
    } catch (error) {
      logAppError("App", error, {
        entryId: entry.id,
        installmentGroupId: entry.installmentGroupId,
        scope,
        step: "delete_entry",
      });
      showNativeToast(
        isMissingInstallmentTransactionMigration(error)
          ? EntryRegistrationCopy.saveMigrationError
          : AppMessages.editorDeleteError,
      );
      return false;
    }
    return true;
  };

  useEffect(() => {
    if (authOnboarding.step !== "nickname") {
      setIsNicknameScreenReady(false);
      return;
    }

    let timerId: ReturnType<typeof setTimeout> | null = null;
    const idleTask = scheduleIdleTask(() => {
      timerId = setTimeout(() => {
        setIsNicknameScreenReady(true);
      }, 220);
    });

    return () => {
      idleTask.cancel();
      if (timerId) {
        clearTimeout(timerId);
      }
    };
  }, [authOnboarding.step]);

  useInitialNotificationPermission({
    authOnboarding,
    notifications,
    isLedgerLoading: ledgerState.isLoading,
    hasSettledInitialAdTrackingPermission,
  });

  const isScreenReady =
    isSignedInInteractionReady &&
    isNavigationMounted &&
    hasSettledInitialAdTrackingPermission &&
    (!notifications.isSupported || authOnboarding.hasCompletedPermissionOnboarding);
  const canAddEntry = Boolean(ledgerState.activeBook) && !ledgerState.isReadOnlyDueToPlanLimit;
  const visibleClipboardDraft =
    isSignedInInteractionReady && canAddEntry && !isLedgerSheetPresented
      ? clipboardSuggestionDraft
      : null;
  const isEntryStartupReady = isSignedInInteractionReady && isNavigationMounted && canAddEntry;
  const canShowGuide =
    isScreenReady &&
    !notifications.isInitialPermissionCheckPending &&
    !isLedgerSheetPresented &&
    !hasBlockingTask &&
    !isReportPickerOpen &&
    !annualReport.isDownloading &&
    !(canAddEntry && guestEntryDate);
  const calendarReady = canShowGuide && currentScreen === "calendar";
  const calendarNotice = calendarReady ? launchNotice : null;
  const isEntryAdNoticePending = useDailyFirstEntryAdNotice({
    userId: session.user.id,
    isFree: showFirstEntryAd,
    ready: calendarReady && canAddEntry && !calendarNotice,
  });
  const payments = usePaymentNotifications({
    userId: session.user.id,
    book: ledgerState.activeBook,
    entries: ledgerState.entries,
    canAdd: canAddEntry,
    ready: canShowGuide && !calendarNotice && !(calendarReady && isEntryAdNoticePending),
    permissionState: notifications.permissionState,
    requestNotifications: notifications.requestNotifications,
    verifyDay: fetchLedgerEntriesSummary,
    verifyAssets: verifyPaymentAssets,
    quickDraft: (payment) =>
      ledgerState.errorMessage
        ? undefined
        : entryComposerRef.current?.quickPaymentDraft(payment, ledgerState.entries),
    saveDraft: handleSaveEntry,
    openDraft: (payment) => {
      if (!entryComposerRef.current?.importPayment(payment, ledgerState.entries)) return false;
      setIsComposerVisible(true);
      return true;
    },
  });
  useAppNotificationRouting({
    visibleScreen: notificationScreen,
    ledgerState,
    notificationBadges,
    notifications,
    markEntryNotificationsRead,
    userId: session.user.id,
    navigateToStackScreen,
    returnToCalendarRoot,
    onPaymentTap: payments.onPaymentTap,
  });

  const menuSections = useMemo(
    () =>
      buildAllMenuSections({
        showAnnualReportDownload: Boolean(annualReport.bookName),
        hasSharedLedgerNotifications: headerBadges.includes("all-menu"),
        showPayments: payments.visible,
      }),
    [annualReport.bookName, headerBadges, payments.visible],
  );
  const showTutorial =
    canShowGuide &&
    !calendarNotice &&
    !(currentScreen === "all-entries" && deferSearchGuide) &&
    !(calendarReady && canAddEntry && isEntryAdNoticePending) &&
    !(currentScreen === "share" && ledgerState.isReadOnlyDueToPlanLimit);
  const tutorialSheet =
    showTutorial && isHomeSheetScreen(currentScreen) ? currentScreen : undefined;
  const { recordEntrySaved, showEntryAdAfterDismiss } = useDailyFirstEntryAd({
    userId: session.user.id,
    bookId: ledgerState.activeBook?.id ?? null,
    isEntryOpen: isComposerVisible,
    isFree,
    presentAd,
    isReady: showFirstEntryAd && !isEntryAdNoticePending && !ledgerManagementSheet.isPresented,
  });

  const closeComposer = () => composerSheet.closeAfterDismiss(showEntryAdAfterDismiss);

  useResumeGuestEntry({
    date: guestEntryDate,
    selectedDate: ledgerState.selectedDate,
    ready: isEntryStartupReady,
    onSelectDate: ledgerState.handleSelectDate,
    onOpen: () => setIsComposerVisible(true),
    onConsume: onConsumeGuestEntry,
  });

  const renderScreenTitle = (screen: SignedInStackScreen, titleLabel?: string) => (
    <AppNativeHeaderTitle
      title={
        titleLabel ??
        (screen === "charts" ? ledgerState.currentChartMonth.title : getAppScreenLabel(screen))
      }
    />
  );

  if (authOnboarding.isLoading) {
    return (
      <SignedOutAppShell>
        <SessionLoadingScreen />
      </SignedOutAppShell>
    );
  }

  if (authOnboarding.errorMessage) {
    return (
      <SignedOutAppShell key="profile-error" onLayout={onSignedInLayout}>
        <AppPromotionsContext.Provider value={promotions}>
          <StartupErrorScreen
            message={authOnboarding.errorMessage}
            onRetry={authOnboarding.retry}
          />
        </AppPromotionsContext.Provider>
      </SignedOutAppShell>
    );
  }

  if (authOnboarding.step === "nickname") {
    return (
      <SignedOutAppShell key="nickname" onLayout={onSignedInLayout}>
        {isNicknameScreenReady ? (
          <NicknameSetupScreen
            accountEmail={session.user.email ?? null}
            onSubmit={handleCompleteNicknameOnboarding}
            onSwitchAccount={handleSwitchAccountFromNickname}
          />
        ) : (
          <OnboardingTransitionScreen />
        )}
      </SignedOutAppShell>
    );
  }

  return (
    <AppPromotionsContext.Provider value={promotions}>
      <BottomContentInsetContext.Provider value={FooterTabBarUi.contentBottomGap + bottom}>
        <View onLayout={onSignedInLayout} style={styles.container}>
          <StatusBar barStyle={colorScheme === "dark" ? "light-content" : "dark-content"} />
          <SafeAreaView edges={["left", "right"]} style={styles.bodySafeArea}>
            <View
              style={styles.body}
              accessibilityElementsHidden={isLedgerSheetPresented}
              importantForAccessibility={isLedgerSheetPresented ? "no-hide-descendants" : "auto"}
            >
              <View style={styles.navigationShell}>
                <NavigationContainer
                  theme={getAppNavigationTheme()}
                  onReady={() => {
                    setIsNavigationMounted(true);
                    syncCurrentRouteState();
                  }}
                  onStateChange={syncCurrentRouteState}
                  ref={navigationRef}
                >
                  <SignedInStackNavigator
                    bookMembers={entryMembers.members}
                    chatGpt={chatGpt}
                    tutorialSheet={tutorialSheet}
                    disabled={!isSignedInNavigationReady || isLedgerSheetPresented}
                    headerActions={
                      <PrimaryHeaderActions
                        badges={headerBadges}
                        onSearch={() => {
                          if (!navigationRef.isReady()) return;
                          setDeferSearchGuide(!hasSeenTutorial("all-entries"));
                          navigateToSingleInstanceStackScreen(navigationRef, "all-entries", {
                            autoFocusSearch: true,
                          });
                        }}
                        onMenu={() => navigateToStackScreen("all-menu")}
                      />
                    }
                    onFooterHeightChange={setFooterHeight}
                    clipboardSuggestion={
                      visibleClipboardDraft && (
                        <LedgerClipboardSuggestion
                          draft={visibleClipboardDraft}
                          selectedDate={ledgerState.selectedDate}
                          onReview={handleApplyClipboardSuggestion}
                          onDismiss={handleDismissClipboardSuggestion}
                        />
                      )
                    }
                    entryAppend={{
                      selectedDate: ledgerState.selectedDate,
                      disabled: !isSignedInInteractionReady || !canAddEntry,
                      hintLabel: !isSignedInInteractionReady
                        ? EntryComposerCopy.loading
                        : !ledgerState.activeBook
                          ? EntryComposerCopy.selectBookHint
                          : ledgerState.isReadOnlyDueToPlanLimit
                            ? EntryComposerCopy.unavailable
                            : undefined,
                      firstEntryHint:
                        showTutorial &&
                        calendarReady &&
                        canAddEntry &&
                        ledgerState.activeBook &&
                        !visibleClipboardDraft &&
                        !ledgerState.errorMessage &&
                        !ledgerState.isLoadingSelectedDateEntries &&
                        !ledgerState.selectedEntries.length &&
                        !ledgerState.entries.length ? (
                          <FirstEntryHint
                            key={ledgerState.activeBook.id}
                            bookId={ledgerState.activeBook.id}
                            footerHeight={footerHeight}
                          />
                        ) : undefined,
                      onAdd: handleOpenEntryFromCalendar,
                    }}
                    accountProviderLabel={accountProviderLabel}
                    adTrackingPermissionState={adTrackingPermissionState}
                    calendarSummaryBaseDay={calendarSummaryModeSetting.calendarSummaryBaseDay}
                    calendarSummaryMode={calendarSummaryModeSetting.calendarSummaryMode}
                    email={session.user.email ?? ""}
                    fallbackDisplayName={fallbackDisplayName}
                    hasAvailablePlusPackage={subscription.hasAvailablePlusPackage}
                    subscriptionBilling={subscription.billing}
                    onRetrySubscription={subscription.retry}
                    calendarHeatmapMode={calendarHeatmapSetting.mode}
                    isPlusActive={subscription.isPlusActive}
                    ledgerState={ledgerState}
                    notificationPreferenceGroups={notifications.preferenceGroups}
                    notificationPermissionLabel={notifications.permissionLabel}
                    notificationPermissionState={notifications.permissionState}
                    notificationStatusMessage={notifications.statusMessage}
                    onChangeCalendarSummaryMode={
                      calendarSummaryModeSetting.updateCalendarSummaryMode
                    }
                    onChangeCalendarSummaryBaseDay={
                      calendarSummaryModeSetting.updateCalendarSummaryBaseDay
                    }
                    onChangeNotificationThreshold={notifications.updateThresholdValue}
                    onChangeNotificationThresholdEnabled={notifications.updateThresholdEnabled}
                    onChangeNotificationThresholdPeriod={notifications.updateThresholdPeriod}
                    onDeleteSelectedEntry={handleDeleteEntryFromCalendar}
                    onEditSelectedEntryFromAllEntries={handleEditEntryFromAllEntries}
                    onEditSelectedEntryFromCalendar={handleEditEntryFromCalendar}
                    onAddFrequentEntry={(entry) => {
                      if (!ledgerState.activeBook?.id) return;
                      try {
                        const added = addFrequentEntry(
                          frequentEntryStorage,
                          session.user.id,
                          ledgerState.activeBook?.id,
                          entry,
                        );
                        showNativeToast(added ? FrequentEntryCopy.added : FrequentEntryCopy.exists);
                      } catch {
                        showNativeToast(FrequentEntryCopy.error);
                      }
                    }}
                    onDuplicateEntry={handleDuplicateEntry}
                    onOpenAdTrackingSettings={handleOpenAdTrackingSettings}
                    onOpenReportCategoryEntries={(categories, entryType, dateRange, members) => {
                      const bookId = ledgerState.activeBook?.id;
                      if (
                        !bookId ||
                        !navigationRef.isReady() ||
                        navigationRef.getCurrentRoute()?.name !== "charts"
                      )
                        return;
                      navigateToSingleInstanceStackScreen(navigationRef, "charts", {
                        reportCategoryFilter: {
                          bookId,
                          requestId: ++reportCategoryRequestId.current,
                          categories,
                          members,
                          entryType,
                          dateRange,
                        },
                      });
                    }}
                    onOpenSubscriptionManagement={handleOpenSubscriptionManagement}
                    onPurchasePlus={handlePurchasePlus}
                    onPurchaseSupportPackage={handlePurchaseSupportPackage}
                    onRequestAdTrackingPermission={handleRequestAdTrackingPermission}
                    onRequestNotificationPermission={notifications.requestNotifications}
                    onRestorePurchases={handleRestorePurchases}
                    onSelectCalendarDate={ledgerState.handleSelectDate}
                    onPrepayInstallmentEntry={handlePrepayInstallmentEntry}
                    onChangeCalendarHeatmap={calendarHeatmapSetting.updateMode}
                    onToggleNotificationPreference={notifications.updatePreference}
                    plusPriceLabel={subscription.plusPriceLabel}
                    renderScreenTitle={renderScreenTitle}
                    menuSections={menuSections}
                    payments={payments}
                    onSelectMenuItem={(item) => {
                      if ("targetScreen" in item) navigateToStackScreen(item.targetScreen);
                      else if (item.action === "contact-support")
                        navigateToStackScreen("contact-support");
                      else if (item.action === "annual-report-download")
                        void annualReport.handleDownloadReport();
                    }}
                    renderLedgerBooks={() => (
                      <LedgerBooksScreen
                        state={ledgerState}
                        badgedBookIds={badgedLedgerBookIds}
                        onOpenSubscription={handleOpenSubscription}
                        onBeforeCopyShareCode={handleBeforeCopyShareCode}
                        onBeforeSendJoinRequest={handleBeforeSendJoinRequest}
                        onSendPendingJoinRequestNotification={
                          notifications.sendPendingJoinRequestNotification
                        }
                        onSendPushNotificationToBookMembers={
                          notifications.sendPushNotificationToBookMembers
                        }
                        onSendPushNotificationToUsers={notifications.sendPushNotificationToUsers}
                        subscriptionTier={subscription.currentTier}
                        userId={session.user.id}
                      />
                    )}
                    showAdTrackingPermissionCard={showAdTrackingPermissionCard}
                    showNotificationSettings={notifications.showNotificationSettings}
                    adPolicies={availableAds}
                    adsReady={!!activeAds}
                    reservesBannerAdSpace={subscription.isLoading || (isFree && !operations)}
                    subscriptionTier={subscription.currentTier}
                    supportPackages={supportPackages.packages}
                    supportPackagesLoading={supportPackages.isLoading}
                    trackBlockingTask={trackBlockingTask}
                    userId={session.user.id}
                  />
                </NavigationContainer>
              </View>
            </View>
            {calendarNotice}
            {showTutorial &&
            currentScreen !== "calendar" &&
            !tutorialSheet &&
            isTutorialRoute(currentScreen) ? (
              <ScreenTutorial
                key={currentScreen}
                screen={currentScreen}
                canAdd={canAddEntry}
                canCopy={Boolean(ledgerState.activeBook?.shareCode)}
              />
            ) : null}
            <EntryComposer
              ref={entryComposerRef}
              key={composerKey}
              paymentAssets={payments.assets}
              memberOptions={entryMembers}
              categoryHistory={ledgerState}
              sheet={{
                visible: isComposerVisible,
                onClose: closeComposer,
                onDismiss: composerSheet.onDismiss,
              }}
              onDismissClipboard={handleDismissClipboardSuggestion}
              bookId={ledgerState.activeBook?.id ?? null}
              selectedDate={ledgerState.selectedDate}
              userId={session.user.id}
              disabled={
                ledgerState.isReadOnlyDueToPlanLimit ||
                !isSignedInInteractionReady ||
                !ledgerState.activeBook
              }
              unavailableReason={
                ledgerState.isLoading || ledgerState.isBusy
                  ? undefined
                  : !ledgerState.activeBook
                    ? "no-book"
                    : ledgerState.isReadOnlyDueToPlanLimit
                      ? "read-only"
                      : undefined
              }
              onSelectBook={() => {
                if (entryComposerRef.current?.isSaving()) return;
                Keyboard.dismiss();
                composerSheet.closeAfterDismiss(() => setIsLedgerManagementOpen(true));
              }}
              onSave={handleSaveEntry}
              onComplete={closeComposer}
              onConverted={() => {
                void ledgerState.refreshLedger(true);
              }}
            />
            <LedgerBookManagementSheet
              badgedBookIds={badgedLedgerBookIds}
              state={ledgerState}
              isOpen={isLedgerManagementOpen}
              onClose={() => setIsLedgerManagementOpen(false)}
              onDismiss={ledgerManagementSheet.onDismiss}
              onOpenSubscription={() =>
                ledgerManagementSheet.closeAfterDismiss(handleOpenSubscription)
              }
              onBeforeCopyShareCode={handleBeforeCopyShareCode}
              onBeforeSendJoinRequest={handleBeforeSendJoinRequest}
              onSendPendingJoinRequestNotification={
                notifications.sendPendingJoinRequestNotification
              }
              onSendPushNotificationToBookMembers={notifications.sendPushNotificationToBookMembers}
              onSendPushNotificationToUsers={notifications.sendPushNotificationToUsers}
              subscriptionTier={subscription.currentTier}
              userId={session.user.id}
            />
            <AnnualReportRangePickerModal
              selectedYear={annualReport.periodSelection?.selectedYear ?? null}
              onSelectPeriod={annualReport.handleSelectPeriod}
              disabled={annualReport.isDownloading}
              endDate={annualReport.customRangeDraft?.endDate ?? ledgerState.selectedDate}
              isOpen={isReportPickerOpen}
              onClose={
                annualReport.periodSelection
                  ? annualReport.handleClosePeriodPicker
                  : annualReport.handleCloseCustomRangePicker
              }
              onConfirm={annualReport.handleConfirmCustomRange}
              startDate={annualReport.customRangeDraft?.startDate ?? ledgerState.selectedDate}
            />
          </SafeAreaView>
          {hasBlockingTask || ledgerState.isBusy || annualReport.isDownloading ? (
            <BlockingOverlay message={annualReport.progress} />
          ) : null}
        </View>
      </BottomContentInsetContext.Provider>
    </AppPromotionsContext.Provider>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    gestureRoot: {
      flex: 1,
    },
    container: {
      flex: 1,
      backgroundColor: getAppColors().screenBackground,
    },
    topSafeArea: {
      backgroundColor: getAppColors().screenBackground,
    },
    bodySafeArea: {
      flex: 1,
      backgroundColor: getAppColors().screenBackground,
    },
    body: {
      flex: 1,
      backgroundColor: getAppColors().screenBackground,
    },
    navigationShell: {
      flex: 1,
      backgroundColor: getAppColors().screenBackground,
    },
    signedOutSafeArea: {
      backgroundColor: getAppColors().screenBackground,
    },
    signedOutBodySafeArea: {
      flex: 1,
      backgroundColor: getAppColors().screenBackground,
    },
  }),
);
