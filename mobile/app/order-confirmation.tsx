import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, router, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/constants/theme";
import { formatPrice } from "@/utils/format";

export default function OrderConfirmationScreen() {
  const { id, total, tableNumber } = useLocalSearchParams<{ id: string; total: string; tableNumber?: string }>();
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.card}>
        <View style={styles.icon}><Ionicons name="checkmark" size={38} color="#FFFFFF" /></View>
        <Text style={styles.eyebrow}>THANK YOU FOR YOUR ORDER</Text>
        <Text style={styles.title}>Order received</Text>
        <Text style={styles.body}>Your dine-in order has been saved. Please show this order reference at the reception counter and pay there. For home delivery, please call the restaurant.</Text>
        <View style={styles.detail}>
          <Text style={styles.detailLabel}>ORDER REFERENCE</Text>
          <Text style={styles.reference}>#{String(id || "").slice(-8).toUpperCase()}</Text>
          {!!tableNumber && <Text style={styles.table}>Table {tableNumber}</Text>}
          <View style={styles.separator} />
          <View style={styles.row}><Text style={styles.detailLabel}>PAYMENT</Text><Text style={styles.detailValue}>At reception counter</Text></View>
          <View style={styles.row}><Text style={styles.detailLabel}>TOTAL</Text><Text style={styles.total}>{formatPrice(Number(total) || 0)}</Text></View>
        </View>
        <Pressable style={styles.primary} onPress={() => router.replace("/(tabs)/orders")}><Text style={styles.primaryText}>View my orders</Text></Pressable>
        <Pressable style={styles.secondary} onPress={() => router.replace("/(tabs)") }><Text style={styles.secondaryText}>Back to home</Text></Pressable>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.paper, justifyContent: "center", padding: 22 },
  card: { backgroundColor: theme.colors.white, borderRadius: theme.radius.xl, padding: 23, alignItems: "center", borderWidth: 1, borderColor: theme.colors.line },
  icon: { height: 72, width: 72, borderRadius: 40, backgroundColor: theme.colors.green, alignItems: "center", justifyContent: "center", marginBottom: 19 },
  eyebrow: { color: theme.colors.orange, fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  title: { color: theme.colors.ink, fontFamily: "serif", fontSize: 34, fontWeight: "700", marginTop: 7 },
  body: { color: theme.colors.muted, fontSize: 12, lineHeight: 19, textAlign: "center", marginTop: 9 },
  detail: { width: "100%", backgroundColor: theme.colors.paper, borderRadius: 14, padding: 15, marginTop: 20 },
  detailLabel: { color: theme.colors.muted, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
  reference: { color: theme.colors.ink, fontSize: 17, fontWeight: "900", marginTop: 5 },
  table: { color: theme.colors.green, fontSize: 11, fontWeight: "800", marginTop: 4 },
  separator: { borderTopWidth: 1, borderTopColor: theme.colors.line, marginVertical: 12 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 },
  detailValue: { color: theme.colors.green, fontWeight: "800", fontSize: 11 },
  total: { color: theme.colors.green, fontWeight: "900", fontSize: 17 },
  primary: { width: "100%", backgroundColor: theme.colors.green, borderRadius: 999, padding: 14, alignItems: "center", marginTop: 20 },
  primaryText: { color: "#FFFFFF", fontWeight: "900", fontSize: 11 },
  secondary: { padding: 13 },
  secondaryText: { color: theme.colors.green, fontWeight: "800", fontSize: 11 }
});
