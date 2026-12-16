import { AppFontSize, AppLineHeight } from "../../constants/typography";
import { createThemeValue } from "../../lib/appTheme";
import { useAppTheme } from "../../hooks/useAppTheme";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { AuthRequirements } from "../../constants/authRequirements";
import { getAppColors } from "../../constants/colors";
import { EmailAuthCopy, EmailSignUpOtpUi } from "../../constants/emailAuth";
import {
  getFormInputTextStyle,
  getFormLabelTextStyle,
  getInsetBoxStyle,
  StatusMessageTextStyle,
  getActionSurfaceStyle,
} from "../../constants/uiStyles";
import { ActionButton } from "../ActionButton";
import { TextLinkButton } from "../TextLinkButton";

type EmailSignUpOtpCardProps = {
  copy?: {
    otpTitle: string;
    otpSubtitle: string;
    verifyOtpAction: string;
    editCredentialsAction: string;
  };
  submitLabel?: string;
  email: string;
  onChangeToken: (value: string) => void;
  onEditCredentials: () => void;
  onResend: () => void | Promise<void>;
  onSubmit: () => void | Promise<void>;
  resendDisabled: boolean;
  resendLabel: string;
  resending?: boolean;
  statusMessage: string | null;
  submitting?: boolean;
  token: string;
};

export function EmailSignUpOtpCard({
  copy = EmailAuthCopy.signUp,
  submitLabel,
  email,
  onChangeToken,
  onEditCredentials,
  onResend,
  onSubmit,
  resendDisabled,
  resendLabel,
  resending = false,
  statusMessage,
  submitting = false,
  token,
}: EmailSignUpOtpCardProps) {
  const styles = getStyles();
  useAppTheme();
  const normalizedToken = token.trim();
  const canSubmit =
    normalizedToken.length === AuthRequirements.emailOtpLength && /^\d+$/.test(normalizedToken);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>{copy.otpTitle}</Text>
        <Text style={styles.subtitle}>{copy.otpSubtitle}</Text>
      </View>
      <View style={styles.emailBox}>
        <Text style={styles.emailLabel}>{EmailAuthCopy.signUp.emailLabel}</Text>
        <Text style={styles.emailValue}>{email.trim()}</Text>
      </View>
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>{EmailAuthCopy.signUp.otpLabel}</Text>
        <TextInput
          autoCapitalize="none"
          autoComplete="one-time-code"
          importantForAutofill="yes"
          editable={!submitting && !resending}
          keyboardType="number-pad"
          maxLength={AuthRequirements.emailOtpLength}
          onChangeText={onChangeToken}
          placeholder={EmailAuthCopy.signUp.otpPlaceholder}
          style={styles.input}
          textContentType="oneTimeCode"
          value={token}
        />
      </View>
      <View style={styles.actionGroup}>
        <ActionButton
          disabled={!canSubmit || submitting || resending}
          fullWidth
          label={submitLabel ?? copy.verifyOtpAction}
          loading={submitting}
          onPress={onSubmit}
          size="large"
          variant="primary"
        />
        <View style={styles.secondaryActionRow}>
          <ActionButton
            disabled={resendDisabled || submitting || resending}
            label={resendLabel}
            loading={resending}
            onPress={onResend}
            size="inline"
            variant="secondary"
          />
          <TextLinkButton
            align="center"
            disabled={submitting || resending}
            label={copy.editCredentialsAction}
            onPress={onEditCredentials}
          />
        </View>
      </View>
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
    header: {
      gap: 4,
    },
    title: {
      color: getAppColors().text,
      fontSize: AppFontSize.title,
      fontWeight: "800",
    },
    subtitle: {
      color: getAppColors().mutedStrongText,
      fontSize: AppFontSize.body,
      lineHeight: AppLineHeight.body,
    },
    emailBox: {
      ...getInsetBoxStyle(),
      gap: 4,
    },
    emailLabel: {
      color: getAppColors().mutedText,
      fontSize: AppFontSize.caption,
      fontWeight: "700",
    },
    emailValue: {
      color: getAppColors().text,
      fontSize: AppFontSize.label,
      fontWeight: "600",
    },
    fieldGroup: {
      gap: 6,
    },
    label: getFormLabelTextStyle(),
    input: getFormInputTextStyle(),
    actionGroup: {
      gap: EmailSignUpOtpUi.actionGroupGap,
    },
    secondaryActionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      flexWrap: "wrap",
      gap: EmailSignUpOtpUi.secondaryActionGap,
    },
    status: {
      color: getAppColors().primary,
      ...StatusMessageTextStyle,
    },
  }),
);
