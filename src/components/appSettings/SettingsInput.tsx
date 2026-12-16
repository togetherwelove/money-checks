import { TextInput, type TextInputProps, View } from "react-native";
import { getAppColors } from "../../constants/colors";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { SettingsGroup } from "./SettingsGroup";

type Props = TextInputProps & { title?: string };

export function SettingsInput({ title, placeholder, ...input }: Props) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  return (
    <SettingsGroup title={title}>
      <View style={styles.singleLineField}>
        <View>
          <TextInput
            accessibilityLabel={title ?? placeholder}
            autoComplete="off"
            autoCorrect={false}
            importantForAutofill="no"
            placeholder={placeholder}
            placeholderTextColor={getAppColors().mutedText}
            returnKeyType="done"
            style={styles.singleLineInput}
            submitBehavior="blurAndSubmit"
            textContentType="none"
            {...input}
          />
          <View pointerEvents="none" accessible={false} style={styles.inputUnderline} />
        </View>
      </View>
    </SettingsGroup>
  );
}
