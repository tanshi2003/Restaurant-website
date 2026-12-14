import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View, Pressable } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/constants/theme";
import { menuItems } from "@/data/menu";
import { useCartStore } from "@/store/cart";
import { formatPrice, imageUrl } from "@/utils/format";
import { DishCard } from "@/components/DishCard";
import { fallbackPairings, type Pairing, type TasteGroup } from "@/lib/recommendations";

export default function BagScreen() {
  const items = useCartStore((state) => state.items);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const rows = Object.entries(items).map(([id, quantity]) => ({
    dish: menuItems.find((item) => item.id === Number(id)),
    quantity
  })).filter((row) => row.dish);
  const subtotal = rows.reduce((sum, row) => sum + (row.dish?.price || 0) * row.quantity, 0);
  const cartDishes = useMemo(() => rows.map((row) => row.dish).filter((dish): dish is NonNullable<typeof dish> => Boolean(dish)), [items]);
  const [recommendations, setRecommendations] = useState<Pairing[]>([]);
  const [selectedTaste, setSelectedTaste] = useState<TasteGroup | null>(null);
  useEffect(() => {
    let active = true;
    const fallback = fallbackPairings(menuItems, cartDishes, selectedTaste);
    setRecommendations(fallback);
    if (!cartDishes.length) return () => { active = false; };
    fetch("https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/menu-recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        menu: menuItems.map((dish) => ({ ...dish, available: true, imageStatus: "ready" })),
        taste: selectedTaste,
        cart: cartDishes.map((dish) => ({ id: dish.id, name: dish.name, diet: dish.diet, category: dish.category, section: dish.section, subcategory: dish.subcategory, cuisine: dish.cuisine, keywords: dish.keywords, description: dish.description }))
      })
    }).then((response) => response.ok ? response.json() : Promise.reject(new Error("recommendations unavailable")))
      .then((data) => {
        if (!active || !Array.isArray(data.recommendations)) return;
        setRecommendations(data.recommendations.map((entry: { id: number; reason?: string }) => ({
          id: Number(entry.id), reason: String(entry.reason || "A lovely match for your order.")
        })).filter((entry: Pairing) => menuItems.some((dish) => dish.id === entry.id) && !items[entry.id]));
      }).catch(() => { /* Keep deterministic local pairings. */ });
    return () => { active = false; };
  }, [items, cartDishes, selectedTaste]);
  const recommendationDishes = recommendations
    .map((entry) => ({ ...entry, dish: menuItems.find((dish) => dish.id === entry.id) }))
    .filter((entry) => entry.dish && !items[entry.id]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>GOOD THINGS, GATHERED</Text>
      <Text style={styles.title}>Your bag</Text>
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
          {recommendationDishes.length > 0 ? (
            <View style={styles.recommendations}>
              <Text style={styles.recommendationEyebrow}>A LITTLE SOMETHING EXTRA</Text>
              <Text style={styles.recommendationTitle}>Still hungry? These go perfectly with your order!</Text>
              <Text style={styles.recommendationSubtitle}>Complete Your Meal, with thoughtful pairings from the menu.</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tasteList}>
                {(["Spicy & Filling", "Light & Refreshing", "Sweet Cravings", "Comfort Food", "Quick Bites"] as TasteGroup[]).map((taste) => (
                  <Pressable key={taste} onPress={() => setSelectedTaste((current) => current === taste ? null : taste)} style={[styles.tasteChip, selectedTaste === taste && styles.tasteChipActive]}>
                    <Text style={[styles.tasteText, selectedTaste === taste && styles.tasteTextActive]}>{taste}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recommendationList}>
                {recommendationDishes.map(({ dish, reason }) => dish ? (
                  <View key={dish.id} style={styles.recommendationCard}>
                    <DishCard
                      dish={dish}
                      compact
                      quantity={0}
                      onAdd={() => setQuantity(dish.id, 1)}
                      onQuantityChange={(quantity) => setQuantity(dish.id, quantity)}
                      onPress={() => router.push({ pathname: "/dish/[id]", params: { id: String(dish.id) } })}
                    />
                    <Text style={styles.pairingReason}>{reason}</Text>
                  </View>
                ) : null)}
              </ScrollView>
            </View>
          ) : null}
          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>Order summary</Text>
            <Line label="Subtotal" value={formatPrice(subtotal)} />
            <View style={styles.separator} />
            <Line label="Total" value={formatPrice(subtotal)} strong />
          </View>
          <View style={styles.notice}>
            <Ionicons name="cash-outline" size={18} color={theme.colors.green} />
            <Text style={styles.noticeText}>Pay at the reception counter for dine-in orders. For home delivery, please call the restaurant.</Text>
          </View>
          <Pressable onPress={() => router.push("/checkout")} style={styles.checkout}><Text style={styles.checkoutText}>Continue to checkout</Text></Pressable>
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
  recommendations: { marginTop: 18, marginBottom: 6 },
  recommendationEyebrow: { color: theme.colors.orange, fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  recommendationTitle: { color: theme.colors.ink, fontFamily: "serif", fontSize: 23, fontWeight: "700", marginTop: 4 },
  recommendationSubtitle: { color: theme.colors.muted, fontSize: 11, marginTop: 4, marginBottom: 12 },
  tasteList: { gap: 7, paddingBottom: 11 },
  tasteChip: { borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.white, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 8 },
  tasteChipActive: { backgroundColor: theme.colors.green, borderColor: theme.colors.green },
  tasteText: { color: theme.colors.ink, fontSize: 10, fontWeight: "700" },
  tasteTextActive: { color: "#FFFFFF" },
  recommendationList: { gap: 10, paddingRight: 4 },
  recommendationCard: { width: 205 },
  pairingReason: { color: theme.colors.muted, fontSize: 10, lineHeight: 15, paddingHorizontal: 3, paddingTop: 5 },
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
