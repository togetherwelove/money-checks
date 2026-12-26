import { SettingsActionRow } from "./appSettings/SettingsActionRow";
import { SettingsGroup } from "./appSettings/SettingsGroup";
import { getSettingsGroupStyles } from "../constants/settingsGroupStyles";
import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { getMenuStyles } from "../constants/menuStyles";
import { HelpCopy } from "../constants/help";
import { useAppGuides } from "../contexts/AppGuides";
import { ReadingTextProps } from "../constants/textLayout";
import { getSupportingTextStyle } from "../constants/uiStyles";

export function HelpFaqSection() {
  const styles = getStyles();
  useAppTheme();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { faq } = useAppGuides();
  if (!faq.length) return null;

  return (
    <>
      <Text {...ReadingTextProps} style={getSupportingTextStyle()}>
        {HelpCopy.faqDescription}
      </Text>
      {faq.map((group) => (
        <SettingsGroup key={group.id}>
          {group.items.map((item) => {
            const expanded = expandedId === item.id;
            return (
              <View key={item.id} collapsable={false}>
                <SettingsActionRow
                  label={item.question}
                  labelProps={ReadingTextProps}
                  accessibilityLabel={item.question}
                  accessibilityState={{ expanded }}
                  trailingIcon={expanded ? "chevron-up" : "chevron-down"}
                  onPress={() =>
                    setExpandedId((currentId) => (currentId === item.id ? null : item.id))
                  }
                />
                {expanded ? (
                  <View style={styles.answer}>
                    <Text {...ReadingTextProps} style={getMenuStyles().body}>
                      {item.answer}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </SettingsGroup>
      ))}
      <Text {...ReadingTextProps} style={getSupportingTextStyle()}>
        {HelpCopy.moreHelp}
      </Text>
    </>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    answer: { ...getSettingsGroupStyles().body, paddingTop: 0 },
  }),
);
