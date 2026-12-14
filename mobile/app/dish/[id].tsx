import { useLocalSearchParams, router } from "expo-router";
import { Image } from "expo-image";
import { ScrollView, StyleSheet, Text, View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/constants/theme";
import { menuItems } from "@/data/menu";
import { useCartStore } from "@/store/cart";
import { formatPrice, imageUrl } from "@/utils/format";

export default function DishDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const dish = menuItems.find((item) => item.id === Number(id));
  const addItem = useCartStore((state) => state.addItem);

  if (!dish) return <View style={styles.empty}><Text style={styles.title}>Dish not found.</Text></View>;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="arrow-back" size={20} color={theme.colors.green} /><Text style={styles.backText}>Back to menu</Text></Pressable>
      <Image source={{ uri: imageUrl(dish.image) }} style={styles.image} contentFit="cover" transition={200} />
      <Text style={styles.eyebrow}>{dish.category.toUpperCase()} · {dish.diet === "veg" ? "VEGETARIAN" : "CHECK WITH KITCHEN"}</Text>
      <Text style={styles.title}>{dish.name}</Text>
      <Text style={styles.price}>{formatPrice(dish.price)}</Text>
      <Text style={styles.description}>{dish.description}</Text>
      <View style={styles.note}><Ionicons name="leaf-outline" color={theme.colors.green} size={18} /><Text style={styles.noteText}>For dietary or allergen questions, please confirm directly with the restaurant.</Text></View>
      <Pressable onPress={() => { addItem(dish.id); router.push("/(tabs)/bag"); }} style={styles.add}><Text style={styles.addText}>Add to bag · {formatPrice(dish.price)}</Text></Pressable>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.paper },
  content: { padding: 22, paddingBottom: 40 },
  empty: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.paper },
  back: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 15 },
  backText: { color: theme.colors.green, fontSize: 12, fontWeight: "800" },
  image: { width: "100%", height: 310, borderRadius: theme.radius.lg, backgroundColor: theme.colors.paperDeep },
  eyebrow: { color: theme.colors.orange, fontSize: 9, letterSpacing: 1.5, fontWeight: "800", marginTop: 20 },
  title: { color: theme.colors.ink, fontFamily: "serif", fontSize: 35, fontWeight: "700", marginTop: 8 },
  price: { color: theme.colors.green, fontSize: 18, fontWeight: "900", marginTop: 8 },
  description: { color: theme.colors.muted, fontSize: 13, lineHeight: 21, marginTop: 14 },
  note: { flexDirection: "row", gap: 9, alignItems: "center", backgroundColor: theme.colors.greenSoft, padding: 13, borderRadius: 12, marginTop: 20 },
  noteText: { flex: 1, color: theme.colors.greenDark, fontSize: 11, lineHeight: 16 },
  add: { backgroundColor: theme.colors.green, padding: 16, alignItems: "center", borderRadius: 999, marginTop: 23 },
  addText: { color: theme.colors.white, fontWeight: "800", fontSize: 12 }
});
