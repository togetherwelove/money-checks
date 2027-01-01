import { getSupportContactSheetOptions } from "./supportContactSheetOptions";
import { type AdPolicies, DisplayAdPlacement } from "../constants/ads";
import { calendarHeatmapSheetOptions } from "./calendarHeatmapSheetOptions";
import { sheetCloseOptions } from "./sheetHeaderActions";
import { ChatGptCopy, ChatGptSheetDetents } from "../constants/chatGptConnection";
import type { useChatGptConnection } from "../hooks/useChatGptConnection";
import { chartDetailOptions, homeSheetOptions } from "./homeSheetOptions";
import { ChartSheetContent } from "../components/chartScreen/ChartSheetContent";
import { ChartMonthTitle } from "../components/chartScreen/ChartMonthTitle";
import type { EntryAppendAction } from "../constants/entryAppend";
import { layoutAppScreen } from "../components/AdaptivePage";
import { ScreenTutorial } from "../components/tutorial/ScreenTutorial";
import { primaryHeaderOptions } from "./primaryHeaderOptions";
import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import {
  createNativeStackNavigator,
  type NativeStackNavigationOptions,
  type NativeStackNavigationProp,
} from "@react-navigation/native-stack";
import type { ReactElement, ReactNode } from "react";
import { Keyboard } from "react-native";
import type { SettingsMenuLinksProps } from "../components/appSettings/SettingsMenuLinks";

import { CalendarSummaryModes, type CalendarSummaryMode } from "../constants/calendarSummary";
import type { CalendarHeatmapMode } from "../constants/calendarHeatmap";
import type { LedgerBookMember } from "../types/ledgerBookMember";
import type { OpenReportCategoryEntries, ReportCategoryFilter } from "../constants/allEntries";
import { getAppColors } from "../constants/colors";
import { AppFontSize } from "../constants/typography";
import type { SubscriptionTier, SubscriptionBilling } from "../constants/subscription";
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
import { CalendarHeatmapScreen } from "../screens/CalendarHeatmapScreen";
import { ChartScreen } from "../screens/ChartScreen";
import { ChatGptConnectionScreen } from "../screens/ChatGptConnectionScreen";
import { HelpFaqScreen } from "../screens/HelpFaqScreen";
import { HelpScreen } from "../screens/HelpScreen";
import { HomeScreen } from "../screens/HomeScreen";
import type { PaymentNotificationSettings } from "../hooks/usePaymentNotifications";
import { PaymentNotificationsScreen } from "../screens/PaymentNotificationsScreen";
import { NotificationSettingsScreen } from "../screens/NotificationSettingsScreen";
import { SubscriptionScreen } from "../screens/SubscriptionScreen";
import { SupportContactScreen } from "../screens/SupportContactScreen";
import { SupportScreen } from "../screens/SupportScreen";
import type { InstallmentPrepaymentHandler } from "../types/installmentTransactions";
import type { LedgerEntry } from "../types/ledger";
import type { LedgerEntryDeleteHandler } from "../types/ledgerEntryDeletion";
import type {
  HomeSheetScreen,
  SignedInStackParamList,
  SignedInStackScreen,
} from "./signedInNavigation";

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

export type SignedInStackNavigatorProps = {
  bookMembers: readonly LedgerBookMember[];
  chatGpt: ReturnType<typeof useChatGptConnection>;
  tutorialSheet?: HomeSheetScreen;
  headerActions: ReactElement;
  entryAppend: EntryAppendAction;
  clipboardSuggestion: ReactNode;
  menuSections: SettingsMenuLinksProps["sections"];
  payments: PaymentNotificationSettings;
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
  calendarHeatmapMode: CalendarHeatmapMode;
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
  onEditSelectedEntryFromAllEntries: (entry: LedgerEntry) => void;
  onAddFrequentEntry?: (entry: LedgerEntry) => void;
  onDuplicateEntry: (entry: LedgerEntry) => void;
  onEditSelectedEntryFromCalendar: (entry: LedgerEntry) => void;
  onOpenReportCategoryEntries: OpenReportCategoryEntries;
  onOpenAdTrackingSettings: () => void;
  onOpenSubscriptionManagement: () => Promise<void>;
  onPurchaseSupportPackage: (identifier: SupportPackageIdentifier) => Promise<void>;
  onPurchasePlus: () => Promise<void>;
  onRequestNotificationPermission: () => Promise<boolean>;
  onRequestAdTrackingPermission: () => void;
  onRestorePurchases: () => Promise<void>;
  onSelectCalendarDate: (isoDate: string) => void;
  onPrepayInstallmentEntry: InstallmentPrepaymentHandler;
  onChangeCalendarHeatmap: (mode: CalendarHeatmapMode) => void;
  onToggleNotificationPreference: (
    eventTypes: NotificationEventType | readonly NotificationEventType[],
    enabled: boolean,
  ) => void;
  plusPriceLabel: string | null;
  renderScreenTitle: (screen: SignedInStackScreen, titleLabel?: string) => ReactNode;
  showAdTrackingPermissionCard: boolean;
  showNotificationSettings: boolean;
  adPolicies?: AdPolicies;
  adsReady: boolean;
  reservesBannerAdSpace?: boolean;
  supportPackages: SupportPackageSnapshot[];
  supportPackagesLoading: boolean;
  subscriptionTier: SubscriptionTier;
  subscriptionBilling: SubscriptionBilling;
  onRetrySubscription: () => void;
  trackBlockingTask: BusyTaskTracker;
  userId: string;
};

export function SignedInStackNavigator({
  bookMembers,
  chatGpt,
  tutorialSheet,
  headerActions,
  entryAppend,
  clipboardSuggestion,
  menuSections,
  payments,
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
  calendarHeatmapMode,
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
  onEditSelectedEntryFromAllEntries,
  onAddFrequentEntry,
  onDuplicateEntry,
  onEditSelectedEntryFromCalendar,
  onOpenAdTrackingSettings,
  onOpenReportCategoryEntries,
  onOpenSubscriptionManagement,
  onPurchaseSupportPackage,
  onPurchasePlus,
  onRequestNotificationPermission,
  onRequestAdTrackingPermission,
  onRestorePurchases,
  onSelectCalendarDate,
  onPrepayInstallmentEntry,
  onChangeCalendarHeatmap,
  onToggleNotificationPreference,
  plusPriceLabel,
  renderScreenTitle,
  showAdTrackingPermissionCard,
  showNotificationSettings,
  adPolicies,
  adsReady,
  reservesBannerAdSpace,
  supportPackages,
  supportPackagesLoading,
  subscriptionTier,
  subscriptionBilling,
  onRetrySubscription,
  trackBlockingTask,
  userId,
}: SignedInStackNavigatorProps) {
  useAppTheme();
  const entriesAd = adPolicies?.[DisplayAdPlacement.entries];
  const calendarAd = adPolicies?.[DisplayAdPlacement.calendar];
  const chartAd = adPolicies?.[DisplayAdPlacement.charts];
  const openChatGpt = (navigation: NativeStackNavigationProp<SignedInStackParamList>) => {
    if (!disabled && navigation.isFocused()) navigation.navigate("chatgpt-connection");
  };
  const renderEntries = (filter?: ReportCategoryFilter, onCloseSearch?: () => void) => (
    <AllEntriesScreen
      key={`${ledgerState.activeBook?.id ?? ""}:${filter?.requestId ?? ""}`}
      onCloseSearch={onCloseSearch}
      bookMembers={bookMembers}
      activeBook={ledgerState.activeBook}
      currentUserId={userId}
      reportCategoryFilter={filter}
      clipboardSuggestion={clipboardSuggestion}
      onDeleteEntry={onDeleteSelectedEntry}
      onAddFrequentEntry={onAddFrequentEntry}
      onDuplicateEntry={onDuplicateEntry}
      onEditEntry={onEditSelectedEntryFromAllEntries}
      onPrepayInstallmentEntry={onPrepayInstallmentEntry}
      screenTitle={null}
      showsNativeAds={adsReady && !!entriesAd}
      nativeAdInterval={entriesAd?.entryInterval}
    />
  );
  return (
    <Stack.Navigator
      initialRouteName="calendar"
      screenLayout={layoutAppScreen}
      screenListeners={{
        transitionStart: (event) => {
          if (event.data.closing) Keyboard.dismiss();
        },
      }}
      screenOptions={({ route }) => {
        const screen = route.name;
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
            onClose={navigation.goBack}
            tutorial={tutorialSheet === "assets" && <ScreenTutorial screen="assets" />}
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
            clipboardSuggestion={clipboardSuggestion}
            entryAppend={entryAppend}
            calendarSummaryMode={calendarSummaryMode}
            calendarSummaryBaseDay={calendarSummaryBaseDay}
            calendarHeatmapMode={calendarHeatmapMode}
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
            showsBannerAd={adsReady && !!calendarAd}
            bannerCooldownMs={calendarAd?.cooldownMs}
            reservesBannerAdSpace={reservesBannerAdSpace || !!calendarAd}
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
        {({ route }) => {
          const detail = route.params?.reportCategoryFilter;
          return (
            <ChartSheetContent detail={detail ? renderEntries(detail) : null}>
              <ChartScreen
                key={ledgerState.activeBook?.id}
                tutorial={
                  !detail &&
                  tutorialSheet === "charts" && (
                    <ScreenTutorial
                      key={ledgerState.currentChartMonth.key}
                      screen="charts"
                      allPeriods={ledgerState.currentChartMonth.scope === "all"}
                    />
                  )
                }
                onOpenReportCategoryEntries={onOpenReportCategoryEntries}
                renderScreenTitle={() => null}
                showsBannerAd={!detail && adsReady && !!chartAd}
                bannerCooldownMs={chartAd?.cooldownMs}
                reservesBannerAdSpace={reservesBannerAdSpace || !!chartAd}
                state={ledgerState}
              />
            </ChartSheetContent>
          );
        }}
      </Stack.Screen>
      <Stack.Screen name="account">
        {({ navigation }) => (
          <AccountScreen
            chatGptStatus={ChatGptCopy.status[chatGpt.connection.status]}
            onOpenChatGpt={() => openChatGpt(navigation)}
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
            billing={subscriptionBilling}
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
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="app-settings">
        {({ navigation }) => (
          <AppSettingsScreen
            key={userId}
            calendarSummaryBaseDay={calendarSummaryBaseDay}
            calendarSummaryMode={calendarSummaryMode}
            calendarHeatmapMode={calendarHeatmapMode}
            onChangeCalendarSummaryBaseDay={onChangeCalendarSummaryBaseDay}
            onOpenCalendarHeatmap={() => {
              if (!disabled && navigation.isFocused()) navigation.navigate("calendar-heatmap");
            }}
            screenTitle={null}
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        name="calendar-heatmap"
        options={({ navigation }) => calendarHeatmapSheetOptions(navigation.goBack)}
      >
        {({ navigation }) => (
          <CalendarHeatmapScreen
            navigation={navigation}
            isPlusActive={isPlusActive}
            mode={calendarHeatmapMode}
            onChange={onChangeCalendarHeatmap}
          />
        )}
      </Stack.Screen>
      {payments.visible ? (
        <Stack.Screen name="payment-notifications">
          {() => <PaymentNotificationsScreen settings={payments} />}
        </Stack.Screen>
      ) : null}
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
        {({ navigation }) => (
          <SubscriptionScreen
            billing={subscriptionBilling}
            onRetrySubscription={onRetrySubscription}
            chatGptStatus={ChatGptCopy.status[chatGpt.connection.status]}
            onOpenSubscriptionManagement={onOpenSubscriptionManagement}
            onOpenChatGpt={() => openChatGpt(navigation)}
            hasAvailablePlusPackage={hasAvailablePlusPackage}
            isPlusActive={isPlusActive}
            onPurchasePlus={onPurchasePlus}
            onRestorePurchases={onRestorePurchases}
            plusPriceLabel={plusPriceLabel}
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        name="chatgpt-connection"
        options={({ navigation }) => ({
          presentation: "formSheet",
          animation: "slide_from_bottom",
          sheetAllowedDetents: ChatGptSheetDetents,
          sheetGrabberVisible: true,
          sheetExpandsWhenScrolledToEdge: true,
          headerBackVisible: false,
          ...sheetCloseOptions(ChatGptCopy.close, navigation.goBack),
        })}
      >
        {({ navigation }) => (
          <ChatGptConnectionScreen
            connection={chatGpt.connection}
            onRefresh={chatGpt.refresh}
            onOpenPlus={() => {
              if (!disabled && navigation.isFocused()) navigation.popTo("subscription");
            }}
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
          <HelpScreen
            screenTitle={null}
            onOpenFaq={() => navigation.navigate("help-faq")}
            onOpenSupport={() => navigation.navigate("support")}
          />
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
