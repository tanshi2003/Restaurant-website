import { ScrollView, StyleSheet, Text, View, Pressable } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/constants/theme";
import { menuItems } from "@/data/menu";
import { useCartStore } from "@/store/cart";
import { formatPrice, imageUrl } from "@/utils/format";
import { DishCard } from "@/components/DishCard";

export default function BagScreen() {
  const items = useCartStore((state) => state.items);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const rows = Object.entries(items).map(([id, quantity]) => ({
    dish: menuItems.find((item) => item.id === Number(id)),
    quantity
  })).filter((row) => row.dish);
  const subtotal = rows.reduce((sum, row) => sum + (row.dish?.price || 0) * row.quantity, 0);
  const cartDishes = rows.map((row) => row.dish).filter(Boolean);
  const cartText = cartDishes.map((dish) => [dish?.name, dish?.category, dish?.section, dish?.subcategory, dish?.cuisine, dish?.keywords].filter(Boolean).join(" ").toLowerCase()).join(" ");
  const hasDessert = /dessert|sweet|cake|ice cream|brownie|pastry|gulab|kulfi|waffle/.test(cartText);
  const hasDrink = /beverage|drink|coffee|tea|juice|shake|lassi|mojito/.test(cartText);
  const hasMain = /main course|biryani|rice|curry|paneer|dal|pasta|noodle|pizza|burger|wrap|thali/.test(cartText);
  const hasSide = /starter|side|fries|naan|bread|raita|salad|dip|soup/.test(cartText);
  const recommendations = menuItems
    .filter((dish) => !items[dish.id] && dish.diet !== "unknown")
    .map((dish) => {
      const text = [dish.name, dish.category, dish.section, dish.subcategory, dish.cuisine, dish.keywords, dish.description].filter(Boolean).join(" ").toLowerCase();
      const dessert = /dessert|sweet|cake|ice cream|brownie|pastry|gulab|kulfi|waffle/.test(text);
      const drink = /beverage|drink|coffee|tea|juice|shake|lassi|mojito/.test(text);
      const side = /starter|side|fries|naan|bread|raita|salad|dip|soup/.test(text);
      const main = /main course|biryani|rice|curry|paneer|dal|pasta|noodle|pizza|burger|wrap|thali/.test(text);
      let score = 0;
      if (hasMain && !hasDessert && dessert) score += 7;
      if (hasMain && !hasDrink && drink) score += 5;
      if (hasMain && !hasSide && side) score += 4;
      if (hasSide && !hasMain && main) score += 3;
      if (hasDessert && !hasDrink && drink) score += 4;
      if (hasDrink && !hasDessert && dessert) score += 2;
      if (!hasMain && main) score += 1;
      if (cartDishes.some((cartDish) => cartDish?.cuisine && dish.cuisine === cartDish.cuisine)) score += 1;
      return { dish, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.dish.price - b.dish.price)
    .slice(0, 6)
    .map((entry) => entry.dish);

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
          {recommendations.length > 0 ? (
            <View style={styles.recommendations}>
              <Text style={styles.recommendationEyebrow}>A LITTLE SOMETHING EXTRA</Text>
              <Text style={styles.recommendationTitle}>Complete your meal</Text>
              <Text style={styles.recommendationSubtitle}>Picked to complement everything in your bag.</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recommendationList}>
                {recommendations.map((dish) => (
                  <View key={dish.id} style={styles.recommendationCard}>
                    <DishCard
                      dish={dish}
                      compact
                      quantity={0}
                      onAdd={() => setQuantity(dish.id, 1)}
                      onQuantityChange={(quantity) => setQuantity(dish.id, quantity)}
                      onPress={() => router.push({ pathname: "/dish/[id]", params: { id: String(dish.id) } })}
                    />
                  </View>
                ))}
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
  recommendationList: { gap: 10, paddingRight: 4 },
  recommendationCard: { width: 205 },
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
