import { ScrollView, StyleSheet, Text, View, Pressable, Alert } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/constants/theme";
import { menuItems } from "@/data/menu";
import { useCartStore } from "@/store/cart";
import { formatPrice, imageUrl } from "@/utils/format";

export default function BagScreen() {
  const items = useCartStore((state) => state.items);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const rows = Object.entries(items).map(([id, quantity]) => ({
    dish: menuItems.find((item) => item.id === Number(id)),
    quantity
  })).filter((row) => row.dish);
  const subtotal = rows.reduce((sum, row) => sum + (row.dish?.price || 0) * row.quantity, 0);
  const delivery = rows.length ? (subtotal >= 799 ? 0 : 35) : 0;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>GOOD THINGS, GATHERED</Text>
      <Text style={styles.title}>Your bag.</Text>
      <Text style={styles.subhead}>A little joy is just a few taps away.</Text>
      {rows.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="bag-handle-outline" size={42} color={theme.colors.green} />
          <Text style={styles.emptyTitle}>Your bag is waiting.</Text>
          <Text style={styles.emptyText}>Add a dish you love and it will appear here.</Text>
          <Pressable onPress={() => router.push("/(tabs)/menu")} style={styles.primary}><Text style={styles.primaryText}>Explore menu</Text></Pressable>
        </View>
      ) : (
        <>
          {rows.map(({ dish, quantity }) => dish && (
            <View key={dish.id} style={styles.row}>
              <Image source={{ uri: imageUrl(dish.image) }} style={styles.photo} contentFit="cover" />
              <View style={styles.itemBody}>
                <Text style={styles.itemName}>{dish.name}</Text>
                <Text style={styles.itemPrice}>{formatPrice(dish.price)}</Text>
                <View style={styles.qty}>
                  <Pressable onPress={() => setQuantity(dish.id, quantity - 1)} style={styles.qtyButton}><Text style={styles.qtySymbol}>−</Text></Pressable>
                  <Text style={styles.qtyNumber}>{quantity}</Text>
                  <Pressable onPress={() => setQuantity(dish.id, quantity + 1)} style={styles.qtyButton}><Text style={styles.qtySymbol}>+</Text></Pressable>
                  <Pressable onPress={() => removeItem(dish.id)} style={styles.remove}><Text style={styles.removeText}>Remove</Text></Pressable>
                </View>
              </View>
            </View>
          ))}
          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>Order summary</Text>
            <Line label="Subtotal" value={formatPrice(subtotal)} />
            <Line label="Delivery" value={delivery ? formatPrice(delivery) : "FREE"} />
            <View style={styles.separator} />
            <Line label="Total" value={formatPrice(subtotal + delivery)} strong />
          </View>
          <View style={styles.notice}>
            <Ionicons name="information-circle-outline" size={18} color={theme.colors.green} />
            <Text style={styles.noticeText}>Checkout preview only. Real order placement and online payments are not enabled yet.</Text>
          </View>
          <Pressable onPress={() => Alert.alert("Checkout preview", "Your bag is ready to review. Order placement is currently disabled while menu prices and fulfilment details are verified.")} style={styles.checkout}><Text style={styles.checkoutText}>Continue to checkout</Text></Pressable>
        </>
      )}
    </ScrollView>
  );
}

function Line({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <View style={styles.line}><Text style={[styles.lineLabel, strong && styles.lineStrong]}>{label}</Text><Text style={[styles.lineValue, strong && styles.lineStrong]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.paper },
  content: { padding: 22, paddingBottom: 35 },
  eyebrow: { color: theme.colors.orange, fontWeight: "800", letterSpacing: 1.7, fontSize: 9 },
  title: { color: theme.colors.ink, fontFamily: "serif", fontSize: 37, fontWeight: "700", marginTop: 5 },
  subhead: { color: theme.colors.muted, fontSize: 12, marginTop: 4, marginBottom: 20 },
  empty: { marginTop: 22, alignItems: "center", padding: 30, backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.lg },
  emptyTitle: { color: theme.colors.ink, fontFamily: "serif", fontSize: 23, fontWeight: "700", marginTop: 15 },
  emptyText: { color: theme.colors.muted, fontSize: 12, marginTop: 7, textAlign: "center" },
  primary: { backgroundColor: theme.colors.green, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, marginTop: 16 },
  primaryText: { color: theme.colors.white, fontSize: 11, fontWeight: "800" },
  row: { flexDirection: "row", gap: 13, backgroundColor: theme.colors.white, padding: 11, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.line, marginBottom: 10 },
  photo: { width: 92, height: 92, borderRadius: 12, backgroundColor: theme.colors.paperDeep },
  itemBody: { flex: 1, justifyContent: "center" },
  itemName: { color: theme.colors.ink, fontWeight: "800", fontSize: 13 },
  itemPrice: { color: theme.colors.green, fontWeight: "800", fontSize: 12, marginTop: 5 },
  qty: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 10 },
  qtyButton: { width: 25, height: 25, borderRadius: 15, backgroundColor: theme.colors.greenSoft, alignItems: "center", justifyContent: "center" },
  qtySymbol: { color: theme.colors.green, fontWeight: "800", fontSize: 15 },
  qtyNumber: { color: theme.colors.ink, fontWeight: "800", fontSize: 12 },
  remove: { marginLeft: "auto" },
  removeText: { color: theme.colors.danger, fontSize: 10, fontWeight: "700" },
  summary: { backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.lg, padding: 17, marginTop: 10 },
  summaryTitle: { fontFamily: "serif", color: theme.colors.ink, fontSize: 20, fontWeight: "700", marginBottom: 12 },
  line: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  lineLabel: { color: theme.colors.muted, fontSize: 12 },
  lineValue: { color: theme.colors.ink, fontSize: 12, fontWeight: "700" },
  lineStrong: { color: theme.colors.ink, fontWeight: "900", fontSize: 14 },
  separator: { borderTopWidth: 1, borderTopColor: theme.colors.line, marginVertical: 7 },
  notice: { backgroundColor: theme.colors.greenSoft, borderRadius: 12, padding: 13, flexDirection: "row", gap: 9, marginTop: 15, alignItems: "center" },
  noticeText: { flex: 1, color: theme.colors.greenDark, fontSize: 11, lineHeight: 16 },
  checkout: { backgroundColor: theme.colors.green, padding: 15, borderRadius: 999, alignItems: "center", marginTop: 14 },
  checkoutText: { color: theme.colors.white, fontSize: 12, fontWeight: "800" }
});
