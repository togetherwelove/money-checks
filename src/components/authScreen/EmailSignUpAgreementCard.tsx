import { createThemeValue } from "../../lib/appTheme";
import { useAppTheme } from "../../hooks/useAppTheme";
import type { useSignUpAgreements } from "../../hooks/useSignUpAgreements";
import { LegalLinks } from "../../constants/legal";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { openExternalLink } from "../../lib/openExternalLink";
import { Feather } from "../AppIcons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { getAppColors } from "../../constants/colors";
import { EmailAuthCopy, EmailSignUpAgreementUi } from "../../constants/emailAuth";
import { ReadingTextProps } from "../../constants/textLayout";
import { getActionSurfaceStyle } from "../../constants/uiStyles";
import { ActionButton } from "../ActionButton";
import { TextLinkButton } from "../TextLinkButton";

type EmailSignUpAgreementCardProps = {
  agreements: ReturnType<typeof useSignUpAgreements>;
  onBack: () => void;
  onNext: () => void;
};

export function EmailSignUpAgreementCard({
  agreements,
  onBack,
  onNext,
}: EmailSignUpAgreementCardProps) {
  useAppTheme();
  const styles = getStyles();
  const copy = EmailAuthCopy.signUp;
  return (
    <View style={styles.card}>
      <AgreementRow
        checked={agreements.all}
        label={copy.agreementAllLabel}
        onPress={agreements.toggleAll}
      />
      <View accessible={false} style={getSettingsGroupStyles().innerDivider} />
      <AgreementRow
        checked={agreements.terms}
        label={copy.agreementTermsLabel}
        onPress={agreements.toggleTerms}
        linkLabel={copy.agreementTermsViewLabel}
        url={LegalLinks.termsOfUseUrl}
      />
      <AgreementRow
        checked={agreements.privacy}
        label={copy.agreementPrivacyLabel}
        onPress={agreements.togglePrivacy}
        linkLabel={copy.agreementPrivacyViewLabel}
        url={LegalLinks.privacyPolicyUrl}
      />
      <View style={styles.actionGroup}>
        <ActionButton
          disabled={!agreements.all}
          fullWidth
          label={copy.agreementNextAction}
          onPress={onNext}
          size="large"
          variant="primary"
        />
        <ActionButton
          fullWidth
          label={copy.backAction}
          onPress={onBack}
          size="large"
          variant="secondary"
        />
      </View>
    </View>
  );
}

type AgreementRowProps = {
  checked: boolean;
  label: string;
  onPress: () => void;
  linkLabel?: string;
  url?: string;
};

function AgreementRow({ checked, label, onPress, linkLabel, url }: AgreementRowProps) {
  const styles = getStyles();
  useAppTheme();
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={
          url ? `${EmailAuthCopy.signUp.agreementRequiredPrefix} ${label}` : label
        }
        accessibilityState={{ checked }}
        onPress={onPress}
        style={styles.labelButton}
      >
        <View style={[styles.checkbox, checked ? styles.checkedBox : null]}>
          {checked ? (
            <Feather
              color={getAppColors().onPrimary}
              name="check"
              size={EmailSignUpAgreementUi.checkIconSize}
            />
          ) : null}
        </View>
        <Text {...ReadingTextProps} style={styles.label}>
          {url ? (
            <Text {...ReadingTextProps} style={styles.requiredPrefix}>
              [{EmailAuthCopy.signUp.agreementRequiredPrefix}]{" "}
            </Text>
          ) : null}
          {label}
        </Text>
      </Pressable>
      {url ? (
        <TextLinkButton
          align="center"
          accessibilityLabel={linkLabel}
          accessibilityRole="link"
          label={EmailAuthCopy.signUp.agreementViewAction}
          onPress={() => void openExternalLink(url, EmailAuthCopy.legalLinkError)}
        />
      ) : null}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    card: {
      ...getActionSurfaceStyle(),
      gap: EmailSignUpAgreementUi.cardGap,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: EmailSignUpAgreementUi.rowGap,
    },
    checkbox: {
      alignItems: "center",
      justifyContent: "center",
      width: EmailSignUpAgreementUi.checkBoxSize,
      height: EmailSignUpAgreementUi.checkBoxSize,
      borderColor: getAppColors().border,
      borderRadius: EmailSignUpAgreementUi.checkBoxBorderRadius,
      borderWidth: EmailSignUpAgreementUi.checkBoxBorderWidth,
      backgroundColor: getAppColors().surface,
    },
    checkedBox: {
      borderColor: getAppColors().primary,
      backgroundColor: getAppColors().primary,
    },
    labelButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: EmailSignUpAgreementUi.rowGap,
      minWidth: 0,
    },
    label: {
      flexShrink: 1,
      color: getAppColors().text,
      fontSize: EmailSignUpAgreementUi.labelFontSize,
      fontWeight: "700",
      lineHeight: EmailSignUpAgreementUi.labelLineHeight,
    },
    requiredPrefix: {
      color: getAppColors().primary,
    },
    actionGroup: {
      gap: EmailSignUpAgreementUi.actionGroupGap,
      paddingTop: EmailSignUpAgreementUi.actionGroupPaddingTop,
    },
  }),
);
