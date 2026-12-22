import { sampleLedger } from "../../maestro/memberFixtures";
import { registerRootComponent } from "expo";
import { useState } from "react";
import { Button } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { EntryComposer } from "../../src/components/entryComposer/EntryComposer";
import { supabase } from "../../src/lib/supabase";
import device from "./device.json";

// The sample fetch handler covers REST only. Do not open category WebSockets in this APK.
supabase.realtime.connect = () => {};

// Only the isolated, offline APK registers this root. Never inject a signed-in session.
const { guest, composer } = device.screen;
const close = () => {};
const noSave = async () => false;

function TestRoot() {
  const [screen, setScreen] = useState<string>();
  if (screen === guest) {
    const App = require("../../src/App").default;
    return <App />;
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
        <Button title={guest} testID={guest} onPress={() => setScreen(guest)} />
        <Button title={composer} testID={composer} onPress={() => setScreen(composer)} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

registerRootComponent(TestRoot);
