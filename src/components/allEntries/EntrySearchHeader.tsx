import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AllEntriesFilterCopy as Copy, AllEntriesFilterUi } from "../../constants/allEntries";
import { getAppColors } from "../../constants/colors";
import { HeaderActionUi as Ui } from "../../constants/headerActions";
import { AppLayout } from "../../constants/layout";
import { CompactTextProps } from "../../constants/textLayout";
import { AppFontSize } from "../../constants/typography";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import { tutorialTargets } from "../../lib/tutorialTargets";
import { ActionCapsule, supportsInteractiveGlass } from "../ActionCapsule";
import { Feather } from "../AppIcons";
import { HeaderGlass } from "../HeaderGlass";

type Props = {
  value: string;
  onChangeText: (value: string) => void;
  onClose: () => void;
  filterButton: ReactNode;
};

export function EntrySearchHeader({ value, onChangeText, onClose, filterButton }: Props) {
  useAppTheme();
  const styles = getStyles();
  const colors = getAppColors();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [offset] = useState(() => new Animated.Value(-Ui.buttonSize));
  useEffect(() => {
    let active = true;
    const slide = Animated.timing(offset, {
      toValue: 0,
      duration: AllEntriesFilterUi.searchEntranceMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (reduce) => {
        if (!active) return;
        if (reduce) offset.setValue(0);
        else slide.start();
      },
      () => {
        if (active) offset.setValue(0);
      },
    );
    return () => {
      active = false;
      slide.stop();
    };
  }, [offset]);

  return (
    <SafeAreaView edges={["top"]} style={styles.header} onAccessibilityEscape={onClose}>
      <Animated.View style={[styles.row, { transform: [{ translateY: offset }] }]}>
        <View {...tutorialTargets.search} style={styles.field}>
          <HeaderGlass />
          <Feather name="search" size={Ui.iconSize} color={colors.text} />
          <TextInput
            {...CompactTextProps}
            ref={input}
            autoFocus
            accessibilityLabel={Copy.searchPlaceholder}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={Copy.inlineSearchPlaceholder}
            placeholderTextColor={colors.mutedText}
            returnKeyType="search"
            onChangeText={onChangeText}
            style={styles.input}
            value={value}
          />
          {value.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={Copy.clearSearch}
              onPress={() => {
                onChangeText("");
                input.current?.focus();
              }}
              style={styles.action}
            >
              <Feather name="x-circle" size={Ui.iconSize} color={colors.mutedText} />
            </Pressable>
          ) : null}
          {filterButton}
        </View>
        <ActionCapsule>
          <Pressable
            accessibilityLabel={Copy.closeSearch}
            accessibilityRole="button"
            onPress={() => {
              Keyboard.dismiss();
              onClose();
            }}
            style={
              supportsInteractiveGlass
                ? styles.action
                : ({ pressed }) => [styles.action, pressed && styles.pressed]
            }
          >
            <Feather name="x" size={AppFontSize.display} color={colors.text} />
          </Pressable>
        </ActionCapsule>
      </Animated.View>
    </SafeAreaView>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    header: { alignSelf: "stretch", overflow: "hidden" },
    row: { flexDirection: "row", alignItems: "center", gap: AppLayout.screenPadding },
    field: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row",
      alignItems: "center",
      paddingLeft: AppLayout.cardContentPadding,
    },
    input: {
      flex: 1,
      minWidth: 0,
      minHeight: Ui.buttonSize,
      paddingVertical: AppLayout.compactGap,
      paddingHorizontal: AppLayout.screenPadding,
      color: getAppColors().text,
      fontSize: AppFontSize.label,
    },
    action: {
      width: Ui.buttonSize,
      height: Ui.buttonSize,
      alignItems: "center",
      justifyContent: "center",
    },
    pressed: { opacity: Ui.pressedOpacity },
  }),
);
