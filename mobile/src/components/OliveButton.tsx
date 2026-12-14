import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text } from "react-native";
import { theme } from "@/constants/theme";

export function OliveButton() {
  return (
    <Link href="/olive" asChild>
      <Pressable style={styles.button}>
        <Ionicons name="sparkles" color="#FFFFFF" size={15} />
        <Text style={styles.text}>Ask Olive</Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: theme.colors.orange
  },
  text: { color: "#FFFFFF", fontWeight: "800", fontSize: 12 }
});
