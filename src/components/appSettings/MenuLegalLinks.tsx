import { Pressable, Text, View } from "react-native";
import { AllMenuLegalLinks } from "../../constants/allMenu";
import { getMenuStyles } from "../../constants/menuStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { openExternalLink } from "../../lib/openExternalLink";

export function MenuLegalLinks() {
  useAppTheme();
  const styles = getMenuStyles();
  return (
    <View style={styles.legalLinks}>
      {AllMenuLegalLinks.map((item) => (
        <Pressable
          key={item.url}
          accessibilityRole="link"
          onPress={() => void openExternalLink(item.url)}
        >
          <Text style={[styles.description, styles.legalLinkLabel]}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
