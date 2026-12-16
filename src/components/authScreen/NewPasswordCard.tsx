import { useEffect, useState } from "react";
import { AppState, StyleSheet, Text, TextInput, View } from "react-native";

import { getAppColors } from "../../constants/colors";
import { EmailAuthCopy } from "../../constants/emailAuth";
import {
  getActionSurfaceStyle,
  getFormInputTextStyle,
  getFormLabelTextStyle,
  StatusMessageTextStyle,
} from "../../constants/uiStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import { isPasswordConfirmationValid, isPasswordValid } from "../../lib/auth/passwordValidation";
import { ActionButton } from "../ActionButton";
import { TextLinkButton } from "../TextLinkButton";
import {
  PasswordConfirmationRequirement,
  PasswordRequirementChecklist,
} from "./PasswordRequirementChecklist";

const copy = EmailAuthCopy.passwordReset;

type PasswordFieldProps = {
  label: string;
  placeholder: string;
  value: string;
  disabled: boolean;
  onChangeText: (value: string) => void;
};

function PasswordField({ label, placeholder, value, disabled, onChangeText }: PasswordFieldProps) {
  const styles = getStyles();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") setVisible(false);
    });
    return () => subscription.remove();
  }, [visible]);
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <TextLinkButton
          disabled={disabled}
          label={visible ? copy.hidePassword : copy.showPassword}
          onPress={() => setVisible((current) => !current)}
        />
      </View>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoComplete="new-password"
        autoCorrect={false}
        editable={!disabled}
        onChangeText={onChangeText}
        placeholder={placeholder}
        secureTextEntry={!visible}
        style={styles.input}
        textContentType="newPassword"
        value={value}
      />
    </View>
  );
}

type NewPasswordCardProps = {
  submitting: boolean;
  onSubmit: (password: string) => Promise<void>;
  retry: boolean;
  statusMessage: string | null;
};

export function NewPasswordCard({
  submitting,
  onSubmit,
  retry,
  statusMessage,
}: NewPasswordCardProps) {
  const styles = getStyles();
  useAppTheme();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const valid = isPasswordValid(password) && isPasswordConfirmationValid(password, confirm);

  return (
    <View style={styles.card}>
      <PasswordField
        label={copy.newPasswordLabel}
        placeholder={copy.newPasswordPlaceholder}
        disabled={submitting}
        value={password}
        onChangeText={setPassword}
      />
      <PasswordRequirementChecklist password={password} />
      <PasswordField
        label={copy.confirmPasswordLabel}
        placeholder={copy.confirmPasswordPlaceholder}
        disabled={submitting}
        value={confirm}
        onChangeText={setConfirm}
      />
      <PasswordConfirmationRequirement confirmPassword={confirm} password={password} />
      <ActionButton
        disabled={!valid || submitting}
        fullWidth
        label={retry ? copy.retry : copy.updateAction}
        loading={submitting}
        onPress={() => onSubmit(password)}
        size="large"
        variant="primary"
      />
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
    card: { ...getActionSurfaceStyle(), gap: 12 },
    field: { gap: 6 },
    labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    label: getFormLabelTextStyle(),
    input: getFormInputTextStyle(),
    status: { color: getAppColors().primary, ...StatusMessageTextStyle },
  }),
);
