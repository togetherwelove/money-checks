import { sampleLedger } from "./memberFixtures";
import { registerRootComponent } from "expo";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { EntryComposer } from "../src/components/entryComposer/EntryComposer";

const { bookId, date, userId } = sampleLedger;

function MemberAlignmentScreen() {
  return (
    <SafeAreaProvider>
      <EntryComposer
        sheet={{ visible: true, onClose() {} }}
        bookId={bookId}
        selectedDate={date}
        userId={userId}
        disabled={false}
        onSave={async () => false}
      />
    </SafeAreaProvider>
  );
}

registerRootComponent(MemberAlignmentScreen);
