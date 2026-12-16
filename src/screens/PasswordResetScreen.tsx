import { useEffect } from "react";
import { ActivityIndicator, BackHandler, StyleSheet, Text, View } from "react-native";

import { ActionButton } from "../components/ActionButton";
import { KeyboardAwareScrollView } from "../components/KeyboardAwareScrollView";
import { TextLinkButton } from "../components/TextLinkButton";
import { EmailSignUpOtpCard } from "../components/authScreen/EmailSignUpOtpCard";
import { NewPasswordCard } from "../components/authScreen/NewPasswordCard";
import { PasswordResetRequestCard } from "../components/authScreen/PasswordResetRequestCard";
import { SignUpCaptchaChallenge } from "../components/authScreen/SignUpCaptchaChallenge";
import { getAppColors } from "../constants/colors";
import { EmailAuthCopy } from "../constants/emailAuth";
import { KeyboardLayout } from "../constants/keyboard";
import { AppLayout } from "../constants/layout";
import { AppMessages } from "../constants/messages";
import { AppFontSize, AppLineHeight } from "../constants/typography";
import { ResponsivePageContentStyle } from "../constants/uiStyles";
import { useAppTheme } from "../hooks/useAppTheme";
import type { RecoveryLink } from "../hooks/usePasswordRecoveryRedirect";
import { usePasswordReset } from "../hooks/usePasswordReset";
import { createThemeValue } from "../lib/appTheme";
import { formatEmailOtpCooldownLabel } from "../lib/auth/emailOtpCooldown";

const copy = EmailAuthCopy.passwordReset;

type PasswordResetScreenProps = {
  initialEmail: string;
  link: RecoveryLink | null;
  onClose: (email: string) => void;
  onComplete: (email: string) => Promise<void>;
  signedIn: boolean;
};

export function PasswordResetScreen(props: PasswordResetScreenProps) {
  const styles = getStyles();
  useAppTheme();
  const reset = usePasswordReset(props);
  const { busy, email, remaining, status, step } = reset;
  const { onClose, signedIn } = props;
  const isPassword = step === "password";
  const sendLabel =
    status?.retry === "send"
      ? copy.retry
      : step === "code"
        ? copy.resendAction
        : copy.requestAction;
  const timedLabel = remaining
    ? `${sendLabel} (${formatEmailOtpCooldownLabel(remaining)})`
    : sendLabel;

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!busy && step !== "complete") onClose(email);
      return true;
    });
    return () => subscription.remove();
  }, [busy, email, onClose, step]);

  return (
    <KeyboardAwareScrollView
      contentContainerStyle={styles.content}
      extraScrollHeight={KeyboardLayout.focusedInputExtraScrollHeightMin}
      style={styles.screen}
    >
      <View style={styles.heroSection}>
        <Text style={styles.brand}>{AppMessages.brand}</Text>
        <Text style={styles.title}>{isPassword ? copy.updateTitle : copy.requestTitle}</Text>
        {isPassword ? <Text style={styles.subtitle}>{email}</Text> : null}
        {isPassword && signedIn ? <Text style={styles.subtitle}>{copy.signedInNotice}</Text> : null}
      </View>
      {step === "request" ? (
        <PasswordResetRequestCard
          disabled={!!busy || remaining > 0}
          email={email}
          onChangeEmail={reset.changeEmail}
          onSubmit={reset.send}
          statusMessage={status?.message ?? null}
          submitLabel={timedLabel}
          submitting={busy === "send"}
        />
      ) : step === "code" ? (
        <EmailSignUpOtpCard
          copy={copy}
          email={email}
          onChangeToken={reset.changeToken}
          onEditCredentials={reset.editEmail}
          onResend={reset.send}
          onSubmit={reset.verifyCode}
          resendDisabled={remaining > 0}
          resendLabel={timedLabel}
          resending={busy === "send"}
          statusMessage={status?.message ?? null}
          submitLabel={status?.retry === "code" ? copy.retry : undefined}
          submitting={busy === "code"}
          token={reset.token}
        />
      ) : isPassword ? (
        <NewPasswordCard
          submitting={!!busy}
          retry={status?.retry === "update"}
          statusMessage={status?.message ?? null}
          onSubmit={reset.update}
        />
      ) : (
        <>
          <Text accessibilityLiveRegion="polite" style={styles.subtitle}>
            {status?.message ?? (step === "link" ? copy.checkingLink : copy.updateSuccess)}
          </Text>
          {status?.retry ? (
            <ActionButton
              fullWidth
              label={copy.retry}
              onPress={step === "link" ? reset.retryLink : reset.retryFinish}
              size="large"
              variant="primary"
            />
          ) : (
            <ActivityIndicator color={getAppColors().primary} />
          )}
        </>
      )}
      {step !== "complete" ? (
        <TextLinkButton
          align="center"
          disabled={!!busy}
          label={signedIn ? copy.close : copy.backToSignInAction}
          onPress={() => onClose(email)}
        />
      ) : null}
      {step === "request" || step === "code" ? (
        <SignUpCaptchaChallenge ref={reset.captchaRef} />
      ) : null}
    </KeyboardAwareScrollView>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: getAppColors().screenBackground,
    },
    content: {
      ...ResponsivePageContentStyle,
      flexGrow: 1,
      padding: AppLayout.screenPadding,
      gap: 16,
      justifyContent: "center",
    },
    heroSection: {
      gap: 8,
      paddingHorizontal: 8,
      marginBottom: 4,
    },
    brand: {
      color: getAppColors().primary,
      fontSize: AppFontSize.body,
      fontWeight: "700",
      letterSpacing: 0.4,
    },
    title: {
      color: getAppColors().text,
      fontSize: AppFontSize.display,
      fontWeight: "800",
    },
    subtitle: {
      color: getAppColors().mutedText,
      fontSize: AppFontSize.body,
      lineHeight: AppLineHeight.body,
    },
  }),
);
