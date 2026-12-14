import { getSupportContactSheetOptions } from "./supportContactSheetOptions";
import { chartDetailOptions, homeSheetOptions } from "./homeSheetOptions";
import { ChartMonthTitle } from "../components/chartScreen/ChartMonthTitle";
import { primaryHeaderOptions } from "./primaryHeaderOptions";
import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import {
  createNativeStackNavigator,
  type NativeStackNavigationOptions,
} from "@react-navigation/native-stack";
import type { ReactElement, ReactNode } from "react";
import { Keyboard } from "react-native";
import type { SettingsMenuLinksProps } from "../components/appSettings/SettingsMenuLinks";

import { CalendarSummaryModes, type CalendarSummaryMode } from "../constants/calendarSummary";
import type { OpenReportCategoryEntries, ReportCategoryFilter } from "../constants/allEntries";
import { getAppColors } from "../constants/colors";
import { AppFontSize } from "../constants/typography";
import type { SubscriptionTier } from "../constants/subscription";
import type { SupportPackageIdentifier } from "../constants/support";
import type { BusyTaskTracker } from "../hooks/ledgerScreenState/types";
import type { LedgerScreenState } from "../hooks/useLedgerScreenState";
import type { AdTrackingPermissionState } from "../lib/ads/trackingTransparency";
import { getAppScreenLabel } from "../lib/appScreenLabels";
import type { NotificationPermissionState } from "../lib/notifications/pushNotifications";
import type { SupportPackageSnapshot } from "../lib/subscription/supportClient";
import type {
  NotificationEventType,
  NotificationThresholdKey,
  NotificationThresholdPeriod,
} from "../notifications/domain/notificationEvents";
import type { NotificationPreferenceGroup } from "../notifications/preferences/notificationPreferences";
import { AccountScreen } from "../screens/AccountScreen";
import { AllEntriesScreen } from "../screens/AllEntriesScreen";
import { AllMenuScreen } from "../screens/AllMenuScreen";
import { AssetsScreen } from "../screens/AssetsScreen";
import { AppSettingsScreen } from "../screens/AppSettingsScreen";
import { ChartScreen } from "../screens/ChartScreen";
import { EntryNativeSheetScreen } from "../screens/EntryNativeSheetScreen";
import { HelpFaqScreen } from "../screens/HelpFaqScreen";
import { HelpScreen } from "../screens/HelpScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { NotificationSettingsScreen } from "../screens/NotificationSettingsScreen";
import { SubscriptionScreen } from "../screens/SubscriptionScreen";
import { SupportContactScreen } from "../screens/SupportContactScreen";
import { SupportScreen } from "../screens/SupportScreen";
import type { InstallmentPrepaymentHandler } from "../types/installmentTransactions";
import type { LedgerEntry } from "../types/ledger";
import type { LedgerEntryDeleteHandler } from "../types/ledgerEntryDeletion";
import type { SignedInStackParamList, SignedInStackScreen } from "./signedInNavigation";

const Stack = createNativeStackNavigator<SignedInStackParamList>();
const getSignedInStackScreenOptions = createThemeValue(
  (): NativeStackNavigationOptions => ({
    animation: "slide_from_right",
    contentStyle: { backgroundColor: getAppColors().screenBackground },
    fullScreenGestureEnabled: false,
    freezeOnBlur: false,
    gestureEnabled: true,
    headerShadowVisible: false,
    headerTitleAlign: "center",
    headerTitleStyle: { fontSize: AppFontSize.title },
    headerBackButtonDisplayMode: "minimal",
    headerTintColor: getAppColors().text,
    headerStyle: { backgroundColor: getAppColors().screenBackground },
  }),
);
const getEntryNativeSheetOptions = createThemeValue(
  (): NativeStackNavigationOptions => ({
    animation: "slide_from_bottom",
    contentStyle: { backgroundColor: getAppColors().transparent },
    gestureEnabled: false,
    headerShown: false,
    presentation: "transparentModal",
  }),
);

export type SignedInStackNavigatorProps = {
  headerActions: ReactElement;
  entryAppend: ReactNode;
  isClipboardSuggestionVisible: boolean;
  menuSections: SettingsMenuLinksProps["sections"];
  onSelectMenuItem: SettingsMenuLinksProps["onSelect"];
  renderLedgerBooks: () => ReactNode;
  disabled: boolean;
  onFooterHeightChange: (height: number) => void;
  accountProviderLabel: string;
  adTrackingPermissionState: AdTrackingPermissionState;
  email: string;
  fallbackDisplayName: string;
  calendarSummaryBaseDay: number | null;
  calendarSummaryMode: CalendarSummaryMode;
  hasAvailablePlusPackage: boolean;
  isCalendarHeatmapEnabled: boolean;
  isPlusActive: boolean;
  ledgerState: LedgerScreenState;
  notificationPreferenceGroups: NotificationPreferenceGroup[];
  notificationPermissionLabel: string;
  notificationPermissionState: NotificationPermissionState;
  notificationStatusMessage: string | null;
  onChangeCalendarSummaryBaseDay: (day: number) => void;
  onChangeCalendarSummaryMode: (mode: CalendarSummaryMode) => void;
  onChangeNotificationThresholdEnabled: (enabled: boolean) => void;
  onChangeNotificationThresholdPeriod: (period: NotificationThresholdPeriod) => void;
  onChangeNotificationThreshold: (key: NotificationThresholdKey, value: string) => void;
  onDeleteSelectedEntry: LedgerEntryDeleteHandler;
  onDiscardEntryDraft: () => void;
  onEditSelectedEntryFromAllEntries: (entry: LedgerEntry) => void;
  onAddFrequentEntry?: (entry: LedgerEntry) => void;
  onDuplicateEntry: (entry: LedgerEntry) => void;
  onEditSelectedEntryFromCalendar: (entry: LedgerEntry) => void;
  onOpenSubscription: () => void;
  onOpenReportCategoryEntries: OpenReportCategoryEntries;
  onOpenAdTrackingSettings: () => void;
  onOpenSubscriptionManagement: () => Promise<void>;
  onPurchaseSupportPackage: (identifier: SupportPackageIdentifier) => Promise<void>;
  onPurchasePlus: () => Promise<void>;
  onRequestNotificationPermission: () => Promise<boolean>;
  onRequestAdTrackingPermission: () => void;
  onRestorePurchases: () => Promise<void>;
  onSaveEntry: () => Promise<boolean>;
  onScreenAppear?: () => void;
  onSelectCalendarDate: (isoDate: string) => void;
  onPrepayInstallmentEntry: InstallmentPrepaymentHandler;
  onToggleCalendarHeatmap: (isEnabled: boolean) => void;
  onToggleNotificationPreference: (
    eventTypes: NotificationEventType | readonly NotificationEventType[],
    enabled: boolean,
  ) => void;
  plusPriceLabel: string | null;
  renderScreenTitle: (screen: SignedInStackScreen, titleLabel?: string) => ReactNode;
  showAdTrackingPermissionCard: boolean;
  showNotificationSettings: boolean;
  showsBannerAd: boolean;
  reservesBannerAdSpace?: boolean;
  supportPackages: SupportPackageSnapshot[];
  supportPackagesLoading: boolean;
  subscriptionTier: SubscriptionTier;
  trackBlockingTask: BusyTaskTracker;
  userId: string;
};

export function SignedInStackNavigator({
  headerActions,
  entryAppend,
  isClipboardSuggestionVisible,
  menuSections,
  onSelectMenuItem,
  renderLedgerBooks,
  disabled,
  onFooterHeightChange,
  accountProviderLabel,
  adTrackingPermissionState,
  email,
  fallbackDisplayName,
  calendarSummaryBaseDay,
  calendarSummaryMode,
  hasAvailablePlusPackage,
  isCalendarHeatmapEnabled,
  isPlusActive,
  ledgerState,
  notificationPreferenceGroups,
  notificationPermissionLabel,
  notificationPermissionState,
  notificationStatusMessage,
  onChangeCalendarSummaryBaseDay,
  onChangeCalendarSummaryMode,
  onChangeNotificationThresholdEnabled,
  onChangeNotificationThresholdPeriod,
  onChangeNotificationThreshold,
  onDeleteSelectedEntry,
  onDiscardEntryDraft,
  onEditSelectedEntryFromAllEntries,
  onAddFrequentEntry,
  onDuplicateEntry,
  onEditSelectedEntryFromCalendar,
  onOpenAdTrackingSettings,
  onOpenSubscription,
  onOpenReportCategoryEntries,
  onOpenSubscriptionManagement,
  onPurchaseSupportPackage,
  onPurchasePlus,
  onRequestNotificationPermission,
  onRequestAdTrackingPermission,
  onRestorePurchases,
  onSaveEntry,
  onScreenAppear,
  onSelectCalendarDate,
  onPrepayInstallmentEntry,
  onToggleCalendarHeatmap,
  onToggleNotificationPreference,
  plusPriceLabel,
  renderScreenTitle,
  showAdTrackingPermissionCard,
  showNotificationSettings,
  showsBannerAd,
  reservesBannerAdSpace = showsBannerAd,
  supportPackages,
  supportPackagesLoading,
  subscriptionTier,
  trackBlockingTask,
  userId,
}: SignedInStackNavigatorProps) {
  useAppTheme();
  const renderEntries = (filter?: ReportCategoryFilter, onCloseSearch?: () => void) => (
    <AllEntriesScreen
      key={`${ledgerState.activeBook?.id ?? ""}:${filter?.requestId ?? ""}`}
      onCloseSearch={onCloseSearch}
      activeBook={ledgerState.activeBook}
      currentUserId={userId}
      reportCategoryFilter={filter}
      entryAppend={isClipboardSuggestionVisible ? entryAppend : null}
      onDeleteEntry={onDeleteSelectedEntry}
      onAddFrequentEntry={onAddFrequentEntry}
      onDuplicateEntry={onDuplicateEntry}
      onEditEntry={onEditSelectedEntryFromAllEntries}
      onPrepayInstallmentEntry={onPrepayInstallmentEntry}
      screenTitle={null}
      showsNativeAds={showsBannerAd}
    />
  );
  return (
    <Stack.Navigator
      initialRouteName="calendar"
      screenListeners={{
        transitionStart: (event) => {
          if (event.data.closing) Keyboard.dismiss();
        },
        transitionEnd: (event) => {
          if (!event.data.closing) onScreenAppear?.();
        },
      }}
      screenOptions={({ route }) => {
        const screen = route.name;
        if (screen === "entry-sheet") return getEntryNativeSheetOptions();
        const isHome = screen === "calendar";
        const isSearch = route.name === "all-entries" && route.params?.autoFocusSearch === true;
        return {
          ...getSignedInStackScreenOptions(),
          ...(isHome && primaryHeaderOptions(headerActions)),
          animation: isHome || isSearch ? "none" : getSignedInStackScreenOptions().animation,
          title: getAppScreenLabel(screen),
          headerShown: !isSearch,
          headerTitle: screen === "calendar" || isSearch ? "" : () => renderScreenTitle(screen),
          headerBackVisible: !isHome,
          gestureEnabled: !isHome,
        };
      }}
    >
      <Stack.Screen name="share">{renderLedgerBooks}</Stack.Screen>
      <Stack.Screen
        name="assets"
        options={({ navigation }) => homeSheetOptions("assets", navigation.goBack)}
      >
        {({ navigation }) => (
          <AssetsScreen
            key={`${userId}:${ledgerState.activeBook?.id}`}
            userId={userId}
            bookId={ledgerState.activeBook?.id ?? null}
            setHeaderOptions={navigation.setOptions}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="calendar">
        {({ navigation }) => (
          <HomeScreen
            navigationDisabled={disabled}
            onFooterHeightChange={onFooterHeightChange}
            onOpenSheet={(screen) => {
              if (disabled || !navigation.isFocused()) return;
              if (screen === "charts") {
                ledgerState.setVisibleChartMonth(ledgerState.visibleMonth);
                navigation.navigate("charts");
              } else navigation.navigate("assets");
            }}
            setHeaderOptions={navigation.setOptions}
            entryAppend={entryAppend}
            calendarSummaryMode={calendarSummaryMode}
            calendarSummaryBaseDay={calendarSummaryBaseDay}
            isCalendarHeatmapEnabled={isCalendarHeatmapEnabled}
            onDeleteSelectedEntry={onDeleteSelectedEntry}
            onAddFrequentEntry={onAddFrequentEntry}
            onDuplicateEntry={onDuplicateEntry}
            onEditSelectedEntry={onEditSelectedEntryFromCalendar}
            onSelectSummaryMode={(mode, day) => {
              if (mode === CalendarSummaryModes.selectedMonth) {
                if (day === undefined) return;
                onChangeCalendarSummaryBaseDay(day);
              }
              onChangeCalendarSummaryMode(mode);
            }}
            onPrepayInstallmentEntry={onPrepayInstallmentEntry}
            onSelectCalendarDate={onSelectCalendarDate}
            showsBannerAd={showsBannerAd}
            reservesBannerAdSpace={reservesBannerAdSpace}
            state={ledgerState}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="entry-sheet" options={getEntryNativeSheetOptions()}>
        {({ route }) => (
          <EntryNativeSheetScreen
            autoFocusContent={route.params?.autoFocusContent ?? false}
            currentUserId={userId}
            onDiscard={onDiscardEntryDraft}
            onSaveEntry={onSaveEntry}
            onPrepayInstallmentEntry={onPrepayInstallmentEntry}
            state={ledgerState}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="all-entries">
        {({ route, navigation }) =>
          renderEntries(
            route.params?.reportCategoryFilter,
            route.params?.autoFocusSearch ? navigation.goBack : undefined,
          )
        }
      </Stack.Screen>
      <Stack.Screen
        name="charts"
        options={({ navigation, route }) => {
          const detail = route.params?.reportCategoryFilter;
          return {
            ...homeSheetOptions("charts", navigation.goBack),
            ...(detail &&
              chartDetailOptions(() => navigation.setParams({ reportCategoryFilter: undefined }))),
            headerTitle: () =>
              detail ? (
                renderScreenTitle("all-entries")
              ) : (
                <ChartMonthTitle
                  currentChartMonth={ledgerState.currentChartMonth}
                  visibleChartMonth={ledgerState.visibleChartMonth}
                  setVisibleChartMonth={ledgerState.setVisibleChartMonth}
                />
              ),
          };
        }}
      >
        {({ route }) =>
          route.params?.reportCategoryFilter ? (
            renderEntries(route.params.reportCategoryFilter)
          ) : (
            <ChartScreen
              onOpenReportCategoryEntries={onOpenReportCategoryEntries}
              renderScreenTitle={() => null}
              showsBannerAd={showsBannerAd}
              reservesBannerAdSpace={reservesBannerAdSpace}
              state={ledgerState}
            />
          )
        }
      </Stack.Screen>
      <Stack.Screen name="account">
        {() => (
          <AccountScreen
            accountProviderLabel={accountProviderLabel}
            adTrackingPermissionState={adTrackingPermissionState}
            email={email}
            fallbackDisplayName={fallbackDisplayName}
            onOpenAdTrackingSettings={onOpenAdTrackingSettings}
            onOpenSubscriptionManagement={onOpenSubscriptionManagement}
            onRequestAdTrackingPermission={onRequestAdTrackingPermission}
            onRestorePurchases={onRestorePurchases}
            screenTitle={null}
            showAdTrackingPermissionCard={showAdTrackingPermissionCard}
            subscriptionTier={subscriptionTier}
            trackBlockingTask={trackBlockingTask}
            userId={userId}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="all-menu">
        {() => (
          <AllMenuScreen
            isPlusActive={isPlusActive}
            menuSections={menuSections}
            onSelectMenuItem={onSelectMenuItem}
            activeBookId={ledgerState.activeBook?.id ?? null}
            canManageCategories={
              Boolean(ledgerState.activeBook) && !ledgerState.isReadOnlyDueToPlanLimit
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="app-settings">
        {() => (
          <AppSettingsScreen
            calendarSummaryBaseDay={calendarSummaryBaseDay}
            calendarSummaryMode={calendarSummaryMode}
            isCalendarHeatmapEnabled={isCalendarHeatmapEnabled}
            onChangeCalendarSummaryBaseDay={onChangeCalendarSummaryBaseDay}
            isPlusActive={isPlusActive}
            onOpenSubscription={onOpenSubscription}
            onToggleCalendarHeatmap={onToggleCalendarHeatmap}
            screenTitle={null}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="notification-settings">
        {() => (
          <NotificationSettingsScreen
            showNotificationSettings={showNotificationSettings}
            notificationPermissionLabel={notificationPermissionLabel}
            notificationPermissionState={notificationPermissionState}
            notificationPreferenceGroups={notificationPreferenceGroups}
            notificationStatusMessage={notificationStatusMessage}
            onChangeNotificationThresholdEnabled={onChangeNotificationThresholdEnabled}
            onChangeNotificationThresholdPeriod={onChangeNotificationThresholdPeriod}
            onChangeNotificationThreshold={onChangeNotificationThreshold}
            onRequestNotificationPermission={onRequestNotificationPermission}
            onToggleNotificationPreference={onToggleNotificationPreference}
            screenTitle={null}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="subscription">
        {() => (
          <SubscriptionScreen
            hasAvailablePlusPackage={hasAvailablePlusPackage}
            isPlusActive={isPlusActive}
            onPurchasePlus={onPurchasePlus}
            onRestorePurchases={onRestorePurchases}
            plusPriceLabel={plusPriceLabel}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="support">
        {() => (
          <SupportScreen
            isLoading={supportPackagesLoading}
            onPurchasePackage={onPurchaseSupportPackage}
            packages={supportPackages}
            screenTitle={null}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="help">
        {({ navigation }) => (
          <HelpScreen screenTitle={null} onOpenFaq={() => navigation.navigate("help-faq")} />
        )}
      </Stack.Screen>
      <Stack.Screen name="help-faq">{() => <HelpFaqScreen screenTitle={null} />}</Stack.Screen>
      <Stack.Screen
        name="contact-support"
        options={({ navigation }) => getSupportContactSheetOptions(() => navigation.goBack())}
      >
        {() => <SupportContactScreen email={email} screenTitle={null} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}
