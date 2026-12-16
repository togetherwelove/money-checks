import { Text, View } from "react-native";
import { AppMessages } from "../../constants/messages";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { AppTextBreakProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { tutorialTargets } from "../../lib/tutorialTargets";
import { SettingsIconButton } from "../appSettings/SettingsIconButton";
import { useShareCodePrompt } from "./useShareCodePrompt";

type SharedLedgerJoinCardProps = {
  disabled?: boolean;
  onChangeShareCodeInput: (value: string) => void;
  onJoin: (shareCode: string) => unknown;
  shareCodeInput: string;
};

export function SharedLedgerJoinCard({
  disabled = false,
  onChangeShareCodeInput,
  onJoin,
  shareCodeInput,
}: SharedLedgerJoinCardProps) {
  useAppTheme();
  const { open, dialog } = useShareCodePrompt();
  const styles = getSettingsGroupStyles();
  const join = async () => {
    if (disabled) return;
    const code = await open(shareCodeInput);
    if (code === null) return;
    onChangeShareCodeInput(code);
    await onJoin(code);
  };

  return (
    <View {...tutorialTargets.join} style={styles.section}>
      <SettingsIconButton
        disabled={disabled}
        icon="users"
        label={AppMessages.accountJoinTitle}
        onPress={join}
      />
      <Text {...AppTextBreakProps} style={styles.caption}>
        {AppMessages.accountJoinSubtitle}
      </Text>
      {dialog}
    </View>
  );
}
