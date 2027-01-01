import { sampleLedger } from "./memberFixtures";
import { registerRootComponent } from "expo";
import { useEntryMembers } from "../src/hooks/useEntryMembers";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { EntryComposer } from "../src/components/entryComposer/EntryComposer";

const { bookId, date, userId } = sampleLedger;

function MemberAlignmentScreen() {
  const members = useEntryMembers(bookId, userId, true);
  return (
    <SafeAreaProvider>
      <EntryComposer
        sheet={{ visible: true, onClose() {} }}
        bookId={bookId}
        memberOptions={members}
        selectedDate={date}
        userId={userId}
        disabled={false}
        onSave={async () => false}
      />
    </SafeAreaProvider>
  );
}

registerRootComponent(MemberAlignmentScreen);
