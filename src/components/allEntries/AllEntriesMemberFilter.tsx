import { Pressable, Text, View } from "react-native";
import { AllEntriesFilterCopy as Copy } from "../../constants/allEntries";
import { getAllEntriesFilterStyles } from "../../constants/allEntriesFilterStyles";
import type { useAllEntriesMembers } from "../../hooks/useAllEntriesMembers";

export function AllEntriesMemberFilter({
  options: { members, status, retry },
  selectedKeys,
  onToggle,
}: {
  options: ReturnType<typeof useAllEntriesMembers>;
  selectedKeys: readonly string[];
  onToggle: (key: string) => void;
}) {
  if (!members?.length && status !== "loading" && status !== "failed") return null;
  const styles = getAllEntriesFilterStyles();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        {Copy.memberLabel}
      </Text>
      {status === "loading" ? <Text style={styles.count}>{Copy.membersLoading}</Text> : null}
      {status === "failed" ? (
        <View style={styles.heading}>
          <Text style={styles.count}>{Copy.membersError}</Text>
          <Pressable accessibilityRole="button" onPress={retry} style={styles.option}>
            <Text style={styles.selectedLabel}>{Copy.retryLabel}</Text>
          </Pressable>
        </View>
      ) : null}
      {members?.length ? (
        <View style={styles.options}>
          {members.map(({ key, label }) => {
            const selected = selectedKeys.includes(key);
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={label}
                onPress={() => onToggle(key)}
                style={[styles.option, selected && styles.selected]}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.optionLabel, selected && styles.selectedLabel]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
