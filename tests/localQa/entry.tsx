import {
  chartBookId,
  chartPurchases,
  failNextMemberLookup,
  sampleLedger,
} from "../../maestro/memberFixtures";
import { registerRootComponent } from "expo";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useState } from "react";
import { Button } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { chartDetailOptions } from "../../src/app/homeSheetOptions";
import { ChartMonthPageContent } from "../../src/components/chartScreen/ChartMonthPageContent";
import { ChartSheetContent } from "../../src/components/chartScreen/ChartSheetContent";
import type { ReportCategoryFilter } from "../../src/constants/allEntries";
import { AppMessages } from "../../src/constants/messages";
import { getChartMonthDataFromCache } from "../../src/hooks/ledgerScreenState/calendarMonthData";
import { getMonthKey, parseIsoDate } from "../../src/utils/calendar";
import { EntryComposer } from "../../src/components/entryComposer/EntryComposer";
import { AllEntriesScreen } from "../../src/screens/AllEntriesScreen";
import { useEntryMembers } from "../../src/hooks/useEntryMembers";
import type { CategoryHistory } from "../../src/lib/categoryFrequency";
import { supabase } from "../../src/lib/supabase";
import device from "./device.json";

// The sample fetch handler covers REST only. Do not open category WebSockets in this APK.
supabase.realtime.connect = () => {};

// Only the isolated, offline APK registers this root. Never inject a signed-in session.
const { guest, composer, shared, chart } = device.screen;
const Stack = createNativeStackNavigator();
const sampleBook = {
  id: sampleLedger.bookId,
  ownerId: sampleLedger.userId,
  name: "생활비",
  shareCode: "",
};
const chartBook = { ...sampleBook, id: chartBookId };
const chartDate = parseIsoDate(sampleLedger.date);
const categoryHistory: CategoryHistory = {
  isCategoryHistoryReady: true,
  visibleMonth: chartDate,
  entries: [
    {
      id: "sample-commute",
      authorId: sampleLedger.userId,
      categoryId: "expense-transport",
      date: sampleLedger.date,
      type: "expense",
    },
  ],
};
const chartMonth = getChartMonthDataFromCache(
  {
    [getMonthKey(chartDate)]: chartPurchases.map((row) => ({
      id: row.id,
      categoryId: row.category_id,
      category: row.category,
      date: row.occurred_on,
      type: "expense",
      content: row.content,
      amount: row.amount,
      targetMemberId: row.target_member_id,
      targetMemberName: row.target_member_display_name,
      note: row.note,
      photoAttachments: [],
    })),
  },
  chartDate,
);
const rejectChanges = async () => false;
const ignore = () => {};
// Simulate a successful save without writing any entries.
const saveSample = async () => true;

function TestRoot() {
  const [screen, setScreen] = useState<string>();
  const [filter, setFilter] = useState<ReportCategoryFilter>();
  const book = screen === chart ? chartBook : sampleBook;
  const needsMembers = screen === composer || screen === shared || screen === chart;
  const members = useEntryMembers(needsMembers ? book.id : null, sampleLedger.userId, needsMembers);
  if (screen === guest) {
    const App = require("../../src/App").default;
    return <App />;
  }
  const close = () => setScreen(undefined);
  if (screen === shared || screen === chart) {
    const entries = (
      <AllEntriesScreen
        activeBook={book}
        currentUserId={sampleLedger.userId}
        bookMembers={members.members}
        onCloseSearch={screen === shared ? close : undefined}
        reportCategoryFilter={filter}
        onDeleteEntry={rejectChanges}
        onDuplicateEntry={ignore}
        onEditEntry={ignore}
        onPrepayInstallmentEntry={rejectChanges}
        screenTitle={null}
        showsNativeAds={false}
      />
    );
    return (
      <SafeAreaProvider>
        <NavigationContainer>
          <Stack.Navigator screenOptions={{ headerShown: screen === chart }}>
            <Stack.Screen
              name={screen}
              options={
                filter
                  ? {
                      title: AppMessages.allEntriesTitle,
                      ...chartDetailOptions(() => setFilter(undefined)),
                    }
                  : { title: chartMonth.title }
              }
            >
              {() =>
                screen === shared ? (
                  entries
                ) : (
                  <ChartSheetContent detail={filter ? entries : null}>
                    <ChartMonthPageContent
                      month={chartMonth}
                      screenTitle={null}
                      onOpenReportCategoryEntries={(categories, entryType, dateRange, selected) =>
                        setFilter({
                          bookId: book.id,
                          categories,
                          entryType,
                          dateRange,
                          members: selected,
                          requestId: Date.now(),
                        })
                      }
                    />
                  </ChartSheetContent>
                )
              }
            </Stack.Screen>
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    );
  }
  if (screen === composer) {
    return (
      <SafeAreaProvider>
        <EntryComposer
          sheet={{ visible: true, onClose: close }}
          bookId={sampleLedger.bookId}
          memberOptions={members}
          categoryHistory={categoryHistory}
          userId={sampleLedger.userId}
          selectedDate={sampleLedger.date}
          disabled={false}
          onSave={saveSample}
          onComplete={close}
        />
      </SafeAreaProvider>
    );
  }
  return (
    <SafeAreaProvider>
      <SafeAreaView>
        <Button title={shared} testID={shared} onPress={() => setScreen(shared)} />
        <Button title={chart} testID={chart} onPress={() => setScreen(chart)} />
        <Button title={guest} testID={guest} onPress={() => setScreen(guest)} />
        <Button
          title={composer}
          testID={composer}
          onPress={() => {
            failNextMemberLookup();
            setScreen(composer);
          }}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

registerRootComponent(TestRoot);
