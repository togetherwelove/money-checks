import { chartBookId, chartPurchases, sampleLedger } from "../../maestro/memberFixtures";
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
import { supabase } from "../../src/lib/supabase";
import device from "./device.json";

// The sample fetch handler covers REST only. Do not open category WebSockets in this APK.
supabase.realtime.connect = () => {};

// Only the isolated, offline APK registers this root. Never inject a signed-in session.
const { guest, composer, chart } = device.screen;
const Stack = createNativeStackNavigator();
const sampleBook = {
  id: sampleLedger.bookId,
  ownerId: sampleLedger.userId,
  name: "생활비",
  shareCode: "",
};
const chartBook = { ...sampleBook, id: chartBookId };
const chartDate = parseIsoDate(sampleLedger.date);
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
const close = () => {};
const noSave = async () => false;

function TestRoot() {
  const [screen, setScreen] = useState<string>();
  const [filter, setFilter] = useState<ReportCategoryFilter>();
  const book = chartBook;
  if (screen === guest) {
    const App = require("../../src/App").default;
    return <App />;
  }
  if (screen === chart) {
    const entries = (
      <AllEntriesScreen
        activeBook={book}
        currentUserId={sampleLedger.userId}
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
          <Stack.Navigator>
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
              {() => (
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
              )}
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
          userId={sampleLedger.userId}
          selectedDate={sampleLedger.date}
          disabled={false}
          onSave={noSave}
        />
      </SafeAreaProvider>
    );
  }
  return (
    <SafeAreaProvider>
      <SafeAreaView>
        <Button title={chart} testID={chart} onPress={() => setScreen(chart)} />
        <Button title={guest} testID={guest} onPress={() => setScreen(guest)} />
        <Button title={composer} testID={composer} onPress={() => setScreen(composer)} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

registerRootComponent(TestRoot);
