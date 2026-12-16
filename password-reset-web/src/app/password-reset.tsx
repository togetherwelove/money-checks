import { Stack } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { AppColors } from "../config/colors";
import { PasswordResetCopy, PasswordResetUi } from "../config/passwordReset";
import { isPasswordValidationComplete, validatePassword } from "../lib/passwordValidation";
import { hasRecoveryProof, updateRecoveryPassword } from "../lib/supabase";
import { recoveryFailure } from "../../../src/lib/auth/recovery/errors";

type RecoveryState = "invalid" | "loading" | "ready" | "success";

export default function PasswordResetPage() {
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [password, setPassword] = useState("");
  const [recoveryState, setRecoveryState] = useState<RecoveryState>("loading");
  const validation = useMemo(
    () => validatePassword(password, confirmPassword),
    [confirmPassword, password],
  );
  const canSubmit =
    recoveryState === "ready" && !isSubmitting && isPasswordValidationComplete(validation);

  useEffect(() => {
    setRecoveryState(hasRecoveryProof() ? "ready" : "invalid");
  }, []);

  const handleSubmit = async () => {
    if (!canSubmit) {
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await updateRecoveryPassword(password);
      setRecoveryState("success");
      setPassword("");
      setConfirmPassword("");
    } catch (error) {
      const failure = recoveryFailure(error);
      if (failure === "expired") {
        setRecoveryState("invalid");
        setPassword("");
        setConfirmPassword("");
      } else if (failure === "network") {
        setErrorMessage(PasswordResetCopy.networkError);
      } else if (
        failure === "limited" ||
        failure === "samePassword" ||
        failure === "weakPassword"
      ) {
        setErrorMessage(PasswordResetCopy[failure]);
      } else {
        setErrorMessage(PasswordResetCopy.updateError);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: PasswordResetCopy.title }} />
      <View style={styles.content}>
        <View style={styles.hero}>
          <Text style={styles.brand}>{PasswordResetCopy.brand}</Text>
          <Text style={styles.title}>{resolveTitle(recoveryState)}</Text>
          <Text style={styles.subtitle}>{resolveDescription(recoveryState)}</Text>
        </View>

        <View style={styles.card}>
          {recoveryState === "loading" ? (
            <View style={styles.centeredState}>
              <ActivityIndicator color={AppColors.primary} size="large" />
              <Text style={styles.stateText}>{PasswordResetCopy.sessionLoading}</Text>
            </View>
          ) : recoveryState === "ready" ? (
            <>
              <PasswordField
                disabled={isSubmitting}
                label={PasswordResetCopy.passwordLabel}
                onChangeText={setPassword}
                placeholder={PasswordResetCopy.passwordPlaceholder}
                value={password}
              />
              <PasswordField
                disabled={isSubmitting}
                label={PasswordResetCopy.confirmPasswordLabel}
                onChangeText={setConfirmPassword}
                placeholder={PasswordResetCopy.confirmPasswordPlaceholder}
                value={confirmPassword}
              />
              <View style={styles.requirements}>
                <RequirementItem
                  complete={validation.minimumLength}
                  label={PasswordResetCopy.requirements.minimumLength}
                />
                <RequirementItem
                  complete={validation.lowercase}
                  label={PasswordResetCopy.requirements.lowercase}
                />
                <RequirementItem
                  complete={validation.uppercase}
                  label={PasswordResetCopy.requirements.uppercase}
                />
                <RequirementItem
                  complete={validation.digit}
                  label={PasswordResetCopy.requirements.digit}
                />
                <RequirementItem
                  complete={validation.confirmation}
                  label={PasswordResetCopy.requirements.confirmation}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={!canSubmit}
                onPress={() => void handleSubmit()}
                style={({ pressed }) => [
                  styles.submitButton,
                  !canSubmit ? styles.submitButtonDisabled : null,
                  pressed && canSubmit ? styles.submitButtonPressed : null,
                ]}
              >
                {isSubmitting ? <ActivityIndicator color={AppColors.white} /> : null}
                <Text style={styles.submitButtonText}>
                  {isSubmitting
                    ? PasswordResetCopy.submittingAction
                    : errorMessage
                      ? PasswordResetCopy.retry
                      : PasswordResetCopy.submitAction}
                </Text>
              </Pressable>
              {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
            </>
          ) : (
            <View style={styles.centeredState}>
              <View style={styles.stateIcon}>
                <Text style={styles.stateIconText}>{recoveryState === "success" ? "✓" : "!"}</Text>
              </View>
              <Text style={styles.stateText}>{resolveDescription(recoveryState)}</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

type PasswordFieldProps = {
  disabled: boolean;
  label: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  value: string;
};

function PasswordField({ disabled, label, onChangeText, placeholder, value }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={() => setVisible((current) => !current)}
        >
          <Text style={styles.toggle}>
            {visible ? PasswordResetCopy.hidePassword : PasswordResetCopy.showPassword}
          </Text>
        </Pressable>
      </View>
      <TextInput
        autoCapitalize="none"
        autoComplete="new-password"
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={AppColors.mutedText}
        accessibilityLabel={label}
        autoCorrect={false}
        editable={!disabled}
        secureTextEntry={!visible}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

type RequirementItemProps = {
  complete: boolean;
  label: string;
};

function RequirementItem({ complete, label }: RequirementItemProps) {
  return (
    <View style={styles.requirementItem}>
      <Text style={[styles.requirementMark, complete ? styles.requirementComplete : null]}>
        {complete ? "✓" : "○"}
      </Text>
      <Text style={[styles.requirementText, complete ? styles.requirementComplete : null]}>
        {label}
      </Text>
    </View>
  );
}

function resolveTitle(recoveryState: RecoveryState): string {
  if (recoveryState === "success") {
    return PasswordResetCopy.successTitle;
  }

  if (recoveryState === "invalid") {
    return PasswordResetCopy.invalidLinkTitle;
  }

  return PasswordResetCopy.title;
}

function resolveDescription(recoveryState: RecoveryState): string {
  if (recoveryState === "success") {
    return PasswordResetCopy.successDescription;
  }

  if (recoveryState === "invalid") {
    return PasswordResetCopy.invalidLinkDescription;
  }

  return PasswordResetCopy.subtitle;
}

const styles = StyleSheet.create({
  screen: {
    alignItems: "center",
    backgroundColor: AppColors.background,
    flex: 1,
    minHeight: "100%",
  },
  content: {
    gap: PasswordResetUi.sectionGap,
    justifyContent: "center",
    maxWidth: PasswordResetUi.contentMaxWidth,
    minHeight: "100%",
    padding: PasswordResetUi.screenPadding,
    width: "100%",
  },
  hero: {
    gap: 8,
  },
  brand: {
    color: AppColors.primary,
    fontSize: 14,
    fontWeight: "800",
  },
  title: {
    color: AppColors.text,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  subtitle: {
    color: AppColors.mutedText,
    fontSize: 15,
    lineHeight: 23,
  },
  card: {
    backgroundColor: AppColors.card,
    borderColor: AppColors.border,
    borderRadius: PasswordResetUi.cardRadius,
    borderWidth: 1,
    gap: PasswordResetUi.sectionGap,
    padding: PasswordResetUi.cardPadding,
  },
  field: {
    gap: PasswordResetUi.fieldGap,
  },
  labelRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  toggle: {
    color: AppColors.primary,
    fontWeight: "700",
  },
  label: {
    color: AppColors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  input: {
    backgroundColor: AppColors.white,
    borderColor: AppColors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: AppColors.text,
    fontSize: 16,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  requirements: {
    gap: 7,
  },
  requirementItem: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  requirementMark: {
    color: AppColors.mutedText,
    fontSize: 14,
    width: 16,
  },
  requirementText: {
    color: AppColors.mutedText,
    fontSize: 13,
  },
  requirementComplete: {
    color: AppColors.primary,
  },
  submitButton: {
    alignItems: "center",
    backgroundColor: AppColors.primary,
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: 16,
  },
  submitButtonDisabled: {
    backgroundColor: AppColors.disabled,
  },
  submitButtonPressed: {
    backgroundColor: AppColors.primaryPressed,
  },
  submitButtonText: {
    color: AppColors.white,
    fontSize: 16,
    fontWeight: "800",
  },
  errorText: {
    color: AppColors.error,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  centeredState: {
    alignItems: "center",
    gap: 14,
    paddingVertical: 20,
  },
  stateIcon: {
    alignItems: "center",
    backgroundColor: AppColors.successBackground,
    borderRadius: 28,
    height: 56,
    justifyContent: "center",
    width: 56,
  },
  stateIconText: {
    color: AppColors.primary,
    fontSize: 28,
    fontWeight: "800",
  },
  stateText: {
    color: AppColors.mutedText,
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
  },
});
