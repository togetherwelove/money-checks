import { AppFontSize, AppLineHeight } from "../../constants/typography";
import { createThemeValue } from "../../lib/appTheme";
import { useAppTheme } from "../../hooks/useAppTheme";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { getAppColors } from "../../constants/colors";
import { EmailAuthCopy } from "../../constants/emailAuth";
import {
  getFormInputTextStyle,
  getFormLabelTextStyle,
  StatusMessageTextStyle,
  getActionSurfaceStyle,
} from "../../constants/uiStyles";
import { ActionButton } from "../ActionButton";
import { TextLinkButton } from "../TextLinkButton";

const copy = EmailAuthCopy.passwordReset;

type PasswordResetRequestCardProps = {
  email: string;
  disabled: boolean;
  submitLabel: string;
  submitting: boolean;
  onChangeEmail: (value: string) => void;
  onEditEmail?: () => void;
  onSubmit: () => void | Promise<void>;
  statusMessage: string | null;
};

export function PasswordResetRequestCard({
  email,
  disabled,
  submitLabel,
  submitting,
  onChangeEmail,
  onEditEmail,
  onSubmit,
  statusMessage,
}: PasswordResetRequestCardProps) {
  const styles = getStyles();
  useAppTheme();
  const canSubmit = Boolean(email.trim());

  return (
    <View style={styles.card}>
      <Text accessibilityLiveRegion="polite" style={styles.subtitle}>
        {onEditEmail ? copy.sentSubtitle : copy.requestSubtitle}
      </Text>
      {onEditEmail ? (
        <Text selectable style={styles.label}>
          {email}
        </Text>
      ) : (
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{EmailAuthCopy.signIn.emailLabel}</Text>
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!submitting}
            importantForAutofill="yes"
            keyboardType="email-address"
            onChangeText={onChangeEmail}
            placeholder={EmailAuthCopy.signIn.emailPlaceholder}
            style={styles.input}
            textContentType="username"
            value={email}
          />
        </View>
      )}
      <ActionButton
        disabled={!canSubmit || disabled}
        fullWidth
        label={submitLabel}
        loading={submitting}
        onPress={onSubmit}
        size="large"
        variant={onEditEmail ? "secondary" : "primary"}
      />
      {onEditEmail ? (
        <TextLinkButton
          align="center"
          disabled={submitting}
          label={copy.editEmailAction}
          onPress={onEditEmail}
        />
      ) : null}
      {statusMessage ? (
        <Text accessibilityLiveRegion="polite" style={styles.status}>
          {statusMessage}
        </Text>
      ) : null}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    card: {
      ...getActionSurfaceStyle(),
      gap: 12,
    },
    subtitle: {
      color: getAppColors().mutedStrongText,
      fontSize: AppFontSize.body,
      lineHeight: AppLineHeight.body,
    },
    fieldGroup: {
      gap: 6,
    },
    label: getFormLabelTextStyle(),
    input: getFormInputTextStyle(),
    status: {
      color: getAppColors().primary,
      ...StatusMessageTextStyle,
    },
  }),
);
