import { AppFontSize, AppLineHeight } from "../constants/typography";
import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { useEffect, useRef, useState } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
import { GuestCopy } from "../constants/guest";
import { TextLinkButton } from "../components/TextLinkButton";

import { KeyboardAwareScrollView } from "../components/KeyboardAwareScrollView";
import { AuthLandingCard } from "../components/authScreen/AuthLandingCard";
import { EmailSignInCard } from "../components/authScreen/EmailSignInCard";
import { EmailSignUpAgreementCard } from "../components/authScreen/EmailSignUpAgreementCard";
import {
  SignUpCaptchaChallenge as AuthCaptchaChallenge,
  type SignUpCaptchaChallengeHandle as AuthCaptchaChallengeHandle,
} from "../components/authScreen/SignUpCaptchaChallenge";
import { getAppColors } from "../constants/colors";
import { EmailAuthCopy } from "../constants/emailAuth";
import { KeyboardLayout } from "../constants/keyboard";
import { AppLayout } from "../constants/layout";
import { useSignUpAgreements } from "../hooks/useSignUpAgreements";
import { AppMessages } from "../constants/messages";
import { ResponsivePageContentStyle } from "../constants/uiStyles";
import {
  canUseAppleSignIn,
  isAppleSignInCancelled,
  signInWithApple,
} from "../lib/auth/appleSignIn";
import {
  resolveEmailPasswordSignInErrorMessage,
  signInWithEmailPassword,
} from "../lib/auth/emailPasswordAuth";
import {
  canUseGoogleSignIn,
  isGoogleSignInCancelled,
  signInWithGoogle,
} from "../lib/auth/googleSignIn";
import { showNativeToast } from "../lib/nativeToast";
import { SignUpScreen } from "./SignUpScreen";

type AuthScreenProps = {
  initialErrorMessage?: string | null;
  initialEmail?: string | null;
  onPasswordReset: (email: string) => void;
  onClose?: () => void;
};

type AuthScreenMode = "landing" | "email-sign-in" | "sign-up" | "social-agreement";
type SocialSignInProvider = "apple" | "google";

export function AuthScreen({
  initialEmail = null,
  initialErrorMessage = null,
  onClose,
  onPasswordReset,
}: AuthScreenProps) {
  const styles = getStyles();
  useAppTheme();
  const [email, setEmail] = useState(initialEmail ?? "");
  const agreements = useSignUpAgreements();
  const [password, setPassword] = useState("");
  const [pendingSocialSignInProvider, setPendingSocialSignInProvider] =
    useState<SocialSignInProvider | null>(null);
  const [screen, setScreen] = useState<AuthScreenMode>(
    initialEmail === null ? "landing" : "email-sign-in",
  );
  const [isEmailSignInSubmitting, setIsEmailSignInSubmitting] = useState(false);
  const [isSocialSubmitting, setIsSocialSubmitting] = useState(false);
  const [isSignUpBusy, setIsSignUpBusy] = useState(false);
  const isAuthBusy = isEmailSignInSubmitting || isSocialSubmitting || isSignUpBusy;
  useEffect(() => {
    if (!onClose) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!isAuthBusy) onClose();
      return true;
    });
    return () => listener.remove();
  }, [onClose, isAuthBusy]);
  const captchaChallengeRef = useRef<AuthCaptchaChallengeHandle>(null);
  const showAppleSignIn = canUseAppleSignIn();
  const showGoogleSignIn = canUseGoogleSignIn();
  const title = resolveAuthScreenTitle(screen, pendingSocialSignInProvider);

  useEffect(() => {
    if (!initialErrorMessage) {
      return;
    }

    console.error("[AuthScreen] Session error", initialErrorMessage);
  }, [initialErrorMessage]);

  const handleSubmit = async () => {
    if (isEmailSignInSubmitting) {
      return;
    }

    setIsEmailSignInSubmitting(true);
    try {
      const captchaToken = await captchaChallengeRef.current?.requestToken();
      if (!captchaToken) {
        return;
      }

      await signInWithEmailPassword(email, password, captchaToken);
    } catch (error) {
      console.error("[AuthScreen] Email password sign-in failed", error);
      showNativeToast(resolveEmailPasswordSignInErrorMessage(error));
    } finally {
      setIsEmailSignInSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (error) {
      if (isGoogleSignInCancelled(error)) {
        return;
      }

      console.error("[AuthScreen] Google sign-in failed", error);
      showNativeToast("Google로 로그인하지 못했어요. 다시 시도해 주세요.");
    }
  };

  const handleAppleSignIn = async () => {
    try {
      await signInWithApple();
    } catch (error) {
      if (isAppleSignInCancelled(error)) {
        return;
      }

      console.error("[AuthScreen] Apple sign-in failed", error);
      showNativeToast("Apple로 로그인하지 못했어요. 다시 시도해 주세요.");
    }
  };

  const handleOpenSocialAgreement = (provider: SocialSignInProvider) => {
    setPendingSocialSignInProvider(provider);
    setScreen("social-agreement");
  };

  const handleBackFromSocialAgreement = () => {
    if (isSocialSubmitting) return;
    setPendingSocialSignInProvider(null);
    agreements.reset();
    setScreen("landing");
  };

  const handleContinueSocialSignIn = async () => {
    if (isSocialSubmitting) return;
    setIsSocialSubmitting(true);
    try {
      if (pendingSocialSignInProvider === "google") {
        await handleGoogleSignIn();
        return;
      }

      if (pendingSocialSignInProvider === "apple") {
        await handleAppleSignIn();
      }
    } finally {
      setIsSocialSubmitting(false);
    }
  };

  const mainLink = onClose ? (
    <TextLinkButton
      align="center"
      label={GuestCopy.closeAuth}
      onPress={onClose}
      disabled={isAuthBusy}
    />
  ) : null;

  return (
    <>
      {screen === "sign-up" ? (
        <SignUpScreen
          footer={mainLink}
          onBusyChange={setIsSignUpBusy}
          onBackToSignIn={() => {
            setPassword("");
            setScreen("landing");
          }}
        />
      ) : (
        <KeyboardAwareScrollView
          contentContainerStyle={styles.content}
          extraScrollHeight={KeyboardLayout.focusedInputExtraScrollHeightMin}
          style={styles.screen}
        >
          <View style={styles.heroSection}>
            {screen === "landing" ? null : <Text style={styles.brand}>{AppMessages.brand}</Text>}
            {screen === "landing" ? (
              <Text style={styles.title}>
                {EmailAuthCopy.signIn.titlePrefix}
                <Text style={styles.titleHighlight}>{EmailAuthCopy.signIn.titleBrand}</Text>
                {EmailAuthCopy.signIn.titleSuffix}
              </Text>
            ) : (
              <Text style={styles.title}>{title}</Text>
            )}
          </View>

          {screen === "email-sign-in" ? (
            <>
              <EmailSignInCard
                email={email}
                onChangeEmail={setEmail}
                onChangePassword={setPassword}
                onOpenPasswordReset={() => {
                  setPassword("");
                  onPasswordReset(email);
                }}
                onOpenSignUp={() => {
                  setPassword("");
                  setScreen("sign-up");
                }}
                onSubmit={handleSubmit}
                password={password}
                submitting={isEmailSignInSubmitting}
              />
              <Pressable
                disabled={isEmailSignInSubmitting}
                onPress={() => {
                  setPassword("");
                  setScreen("landing");
                }}
                style={[
                  styles.backLinkButton,
                  isEmailSignInSubmitting ? styles.disabledBackLinkButton : null,
                ]}
              >
                <Text style={styles.backLinkText}>다른 방법으로 로그인</Text>
              </Pressable>
            </>
          ) : screen === "social-agreement" ? (
            <EmailSignUpAgreementCard
              agreements={agreements}
              onBack={handleBackFromSocialAgreement}
              onNext={handleContinueSocialSignIn}
            />
          ) : (
            <AuthLandingCard
              onAppleSignIn={showAppleSignIn ? () => handleOpenSocialAgreement("apple") : null}
              onEmailSignIn={() => setScreen("email-sign-in")}
              onEmailSignUp={() => {
                setPassword("");
                setScreen("sign-up");
              }}
              onGoogleSignIn={showGoogleSignIn ? () => handleOpenSocialAgreement("google") : null}
            />
          )}

          <View style={styles.supportCard}>
            <Text style={styles.supportLabel}>{EmailAuthCopy.legalConsentNotice}</Text>
          </View>
          {mainLink}
          <AuthCaptchaChallenge ref={captchaChallengeRef} />
        </KeyboardAwareScrollView>
      )}
    </>
  );
}

function resolveAuthScreenTitle(
  screen: AuthScreenMode,
  pendingSocialSignInProvider: SocialSignInProvider | null,
): string {
  if (screen === "email-sign-in") {
    return EmailAuthCopy.signIn.emailTitle;
  }

  if (screen === "social-agreement") {
    if (pendingSocialSignInProvider === "google") {
      return EmailAuthCopy.signIn.googleAgreementTitle;
    }

    if (pendingSocialSignInProvider === "apple") {
      return EmailAuthCopy.signIn.appleAgreementTitle;
    }
  }

  return EmailAuthCopy.signIn.title;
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
      color: getAppColors().mutedText,
      fontSize: AppFontSize.caption,
      fontWeight: "700",
      letterSpacing: 0.4,
    },
    title: {
      color: getAppColors().text,
      fontSize: AppFontSize.display,
      fontWeight: "800",
    },
    titleHighlight: {
      color: getAppColors().primary,
    },
    subtitle: {
      color: getAppColors().mutedText,
      fontSize: AppFontSize.body,
      lineHeight: AppLineHeight.body,
    },
    supportCard: {
      alignItems: "center",
      paddingHorizontal: 8,
    },
    backLinkButton: {
      alignSelf: "center",
      paddingVertical: 4,
    },
    disabledBackLinkButton: {
      opacity: 0.45,
    },
    backLinkText: {
      color: getAppColors().mutedStrongText,
      fontSize: AppFontSize.body,
      fontWeight: "700",
      textDecorationLine: "underline",
    },
    supportLabel: {
      color: getAppColors().mutedStrongText,
      fontSize: AppFontSize.caption,
      fontWeight: "600",
      textAlign: "center",
    },
  }),
);
