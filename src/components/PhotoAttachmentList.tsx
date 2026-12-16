import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { getAppColors } from "../constants/colors";
import {
  PhotoAttachmentCopy as Copy,
  PhotoAttachmentUi as Ui,
} from "../constants/photoAttachments";
import { AppScrollBehavior } from "../constants/scroll";
import { getCompactLabelTextStyle } from "../constants/uiStyles";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";
import { TextLinkButton } from "./TextLinkButton";

type PhotoAttachmentListProps = {
  attachments: readonly { fileName: string; id?: string; uri: string }[];
  disabled?: boolean;
  onPreview?: (uri: string) => void;
  onRemove: (id: string) => void;
};

export function PhotoAttachmentList({
  attachments,
  disabled,
  onPreview,
  onRemove,
}: PhotoAttachmentListProps) {
  useAppTheme();
  if (!attachments.length) return null;
  const styles = getStyles();
  return (
    <ScrollView
      {...AppScrollBehavior}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.list}
    >
      {attachments.map(({ id, uri, fileName }) => {
        const key = id ?? uri;
        const photo = <Image source={{ uri }} style={styles.image} />;
        return (
          <View key={key} style={styles.card}>
            {onPreview ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={Copy.preview(fileName)}
                onPress={() => onPreview(uri)}
              >
                {photo}
              </Pressable>
            ) : (
              photo
            )}
            <Text numberOfLines={1} style={styles.name}>
              {fileName}
            </Text>
            <TextLinkButton
              accessibilityLabel={Copy.removeLabel(fileName)}
              label={Copy.removeAction}
              disabled={disabled}
              onPress={() => onRemove(key)}
            />
          </View>
        );
      })}
    </ScrollView>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    list: { marginHorizontal: -Ui.cardMargin },
    card: { width: Ui.thumbnailSize, marginHorizontal: Ui.cardMargin, gap: Ui.cardGap },
    image: {
      width: "100%",
      height: Ui.thumbnailSize,
      borderRadius: Ui.radius,
      backgroundColor: getAppColors().surfaceMuted,
    },
    name: { ...getCompactLabelTextStyle(), color: getAppColors().text },
  }),
);
