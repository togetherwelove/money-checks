import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { ComposerBlockingModal as Modal } from "./ComposerBlockingModal";
import { PhotoAttachmentCopy, PhotoAttachmentUi } from "../constants/photoAttachments";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getAppColors } from "../constants/colors";
import { AppLayout } from "../constants/layout";
import { ModalCloseButtonUi } from "../constants/modal";
import { CompactTextProps } from "../constants/textLayout";
import {
  EntryDetailFieldStyle,
  getEntryDetailLabelStyle,
  getEntryDetailValueStyle,
  EntryDetailRowStyle,
} from "../constants/entryDetailStyles";
import { ENTRY_PHOTO_PREVIEW_PADDING, EntryPhotoCopy } from "../constants/entryPhotos";
import type { LedgerEntryPhotoAttachment } from "../types/ledger";
import { IconActionButton } from "./IconActionButton";
import { ModalCloseButton } from "./ModalCloseButton";
import { PhotoAttachmentList } from "./PhotoAttachmentList";

type EntryPhotoAttachmentFieldProps = {
  attachments: LedgerEntryPhotoAttachment[];
  onPickAttachments: () => void;
  onRemoveAttachment: (attachmentId: string) => void;
};

export function EntryPhotoAttachmentField({
  attachments,
  onPickAttachments,
  onRemoveAttachment,
}: EntryPhotoAttachmentFieldProps) {
  const styles = getStyles();
  useAppTheme();
  const [previewAttachmentUri, setPreviewAttachmentUri] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  return (
    <>
      <View style={styles.fieldGroup}>
        <View style={styles.header}>
          <Text {...CompactTextProps} style={styles.label}>
            {EntryPhotoCopy.fieldLabel}
          </Text>
          <View style={styles.headerInfo}>
            <Text {...CompactTextProps} style={styles.attachmentCount}>
              {PhotoAttachmentCopy.count(attachments.length)}
            </Text>
            <IconActionButton
              accessibilityLabel={PhotoAttachmentCopy.addAction}
              icon="paperclip"
              onPress={onPickAttachments}
              size="compact"
            />
          </View>
        </View>
        <PhotoAttachmentList
          attachments={attachments}
          onPreview={setPreviewAttachmentUri}
          onRemove={onRemoveAttachment}
        />
      </View>
      <Modal
        animationType="fade"
        onRequestClose={() => setPreviewAttachmentUri(null)}
        transparent
        visible={Boolean(previewAttachmentUri)}
      >
        <View style={styles.previewContainer}>
          <Pressable onPress={() => setPreviewAttachmentUri(null)} style={styles.previewBackdrop}>
            {previewAttachmentUri ? (
              <Image source={{ uri: previewAttachmentUri }} style={styles.previewImage} />
            ) : null}
          </Pressable>
          <View
            style={[
              styles.previewClose,
              {
                top: insets.top + AppLayout.screenPadding,
                right: insets.right + AppLayout.screenPadding,
              },
            ]}
          >
            <ModalCloseButton onPress={() => setPreviewAttachmentUri(null)} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    fieldGroup: EntryDetailFieldStyle,
    header: EntryDetailRowStyle,
    headerInfo: {
      flexDirection: "row",
      alignItems: "center",
      gap: AppLayout.screenPadding,
    },
    label: getEntryDetailLabelStyle(),
    attachmentCount: {
      ...getEntryDetailValueStyle(),
      flexShrink: 1,
    },
    previewContainer: {
      flex: 1,
    },
    previewClose: {
      position: "absolute",
      backgroundColor: getAppColors().surface,
      borderRadius: ModalCloseButtonUi.touchSize / 2,
    },
    previewBackdrop: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: ENTRY_PHOTO_PREVIEW_PADDING,
      backgroundColor: getAppColors().overlay,
    },
    previewImage: {
      width: "100%",
      height: "100%",
      borderRadius: PhotoAttachmentUi.radius,
      resizeMode: "contain",
    },
  }),
);
