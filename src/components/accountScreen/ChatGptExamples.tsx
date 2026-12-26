import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { ChatGptCopy as Copy, ChatGptOptionStyle } from "../../constants/chatGptConnection";
import { getAppColors } from "../../constants/colors";
import { SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { ReadingTextProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { useAppGuides } from "../../contexts/AppGuides";
import { Feather } from "../AppIcons";
import { SettingsRow } from "../appSettings/SettingsRow";
import { ChatGptSection } from "./ChatGptSection";

export function ChatGptExamples({ canWrite }: { canWrite: boolean }) {
  useAppTheme();
  const { chat } = useAppGuides();
  const examples = canWrite ? chat.entryExamples : chat.queryExamples;
  const [copied, setCopied] = useState<string | false | null>(null);
  if (!examples.length) return null;
  const copy = async (example: string) => {
    const success = await Clipboard.setStringAsync(example).catch(() => false);
    setCopied(success && example);
  };

  return (
    <ChatGptSection
      title={chat.hint?.title}
      description={copied === false ? Copy.copyFailed : chat.hint?.body}
    >
      {examples.map((example) => (
        <SettingsRow
          key={example}
          rowStyle={ChatGptOptionStyle}
          label={example}
          labelProps={ReadingTextProps}
          accessibilityLabel={`${Copy.copy}, ${example}`}
          accessibilityValue={copied === example ? { text: Copy.copied } : undefined}
          onPress={() => void copy(example)}
          trailing={
            <Feather
              name={copied === example ? "check" : "copy"}
              size={SettingsGroupDesign.chevronSize}
              color={copied === example ? getAppColors().primary : getAppColors().mutedText}
            />
          }
        />
      ))}
    </ChatGptSection>
  );
}
