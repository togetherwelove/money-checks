import { SettingsEmailRow } from "../components/accountScreen/SettingsEmailRow";
import { PhotoAttachmentList } from "../components/PhotoAttachmentList";
import { SettingsPage } from "../components/appSettings/SettingsPage";
import { PhotoAttachmentCopy } from "../constants/photoAttachments";
import { SupportContactCopy as Copy } from "../constants/supportContact";
import { useSupportContactHeader } from "../hooks/useSupportContactHeader";
import { useSupportContactDraft } from "../hooks/useSupportContactDraft";
import { AppLayout } from "../constants/layout";
import { BottomContentInsetContext } from "../contexts/BottomContentInsetContext";
import { SettingsGroup } from "../components/appSettings/SettingsGroup";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../constants/settingsGroupStyles";
import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import type { ReactNode } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { IconActionButton } from "../components/IconActionButton";
import { getAppColors } from "../constants/colors";
import { getSupportingTextStyle } from "../constants/uiStyles";

type SupportContactScreenProps = {
  email: string;
  screenTitle: ReactNode;
};

export function SupportContactScreen({ email, screenTitle }: SupportContactScreenProps) {
  const styles = getStyles();
  useAppTheme();
  const {
    attachments,
    subject,
    messageBody,
    setSubject,
    setMessageBody,
    removeAttachment,
    handlePickAttachments,
    handleSendSupportMail,
    isBusy,
  } = useSupportContactDraft(email);
  useSupportContactHeader(
    handleSendSupportMail,
    !isBusy && Boolean(subject.trim() && messageBody.trim()),
  );

  return (
    <BottomContentInsetContext.Provider value={AppLayout.cardContentPadding}>
      <SettingsPage screenTitle={screenTitle}>
        <SettingsGroup>
          <SettingsEmailRow email={email} label={Copy.emailLabel} />
        </SettingsGroup>
        <SettingsGroup>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{Copy.subjectLabel}</Text>
            <TextInput
              editable={!isBusy}
              placeholderTextColor={getAppColors().mutedStrongText}
              onChangeText={setSubject}
              accessibilityLabel={Copy.subjectLabel}
              placeholder={Copy.subjectPlaceholder}
              style={styles.input}
              value={subject}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{Copy.bodyLabel}</Text>
            <TextInput
              editable={!isBusy}
              multiline
              placeholderTextColor={getAppColors().mutedStrongText}
              onChangeText={setMessageBody}
              accessibilityLabel={Copy.bodyLabel}
              placeholder={Copy.bodyPlaceholder}
              style={[styles.input, styles.bodyInput]}
              textAlignVertical="top"
              value={messageBody}
            />
          </View>
          <View style={styles.fieldGroup}>
            <View style={styles.attachmentHeader}>
              <IconActionButton
                disabled={isBusy}
                accessibilityLabel={PhotoAttachmentCopy.addAction}
                icon="paperclip"
                onPress={handlePickAttachments}
                size="compact"
              />
              <Text style={styles.attachmentCount}>
                {PhotoAttachmentCopy.count(attachments.length)}
              </Text>
            </View>
            <PhotoAttachmentList
              attachments={attachments}
              disabled={isBusy}
              onRemove={removeAttachment}
            />
          </View>
        </SettingsGroup>
      </SettingsPage>
    </BottomContentInsetContext.Provider>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    fieldGroup: getSettingsGroupStyles().field,
    label: getSettingsGroupStyles().description,
    input: getSettingsGroupStyles().input,
    bodyInput: {
      minHeight: SettingsGroupDesign.multilineMinHeight,
    },
    attachmentHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: SettingsGroupDesign.titleGap,
    },
    attachmentCount: {
      ...getSupportingTextStyle(),
      flexShrink: 1,
    },
  }),
);
