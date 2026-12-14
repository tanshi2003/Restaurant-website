import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable, FlatList } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { theme } from "@/constants/theme";
import { menuItems } from "@/data/menu";
import { DishCard } from "@/components/DishCard";
import { useCartStore } from "@/store/cart";

export default function MenuScreen() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [diet, setDiet] = useState<"all" | "veg">("all");
  const addItem = useCartStore((state) => state.addItem);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const cartItems = useCartStore((state) => state.items);
  const categories = useMemo(() => ["All", ...Array.from(new Set(menuItems.map((item) => item.category)))], []);
  const filtered = useMemo(() => menuItems.filter((item) => {
    const matchesCategory = category === "All" || item.category === category;
    const matchesDiet = diet === "all" || item.diet === "veg";
    const haystack = (item.name + " " + item.category + " " + item.section).toLowerCase();
    return matchesCategory && matchesDiet && haystack.includes(query.trim().toLowerCase());
  }), [query, category, diet]);

  return (
    <View style={styles.screen}>
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>FROM OUR KITCHEN</Text>
        <Text style={styles.title}>The menu</Text>
        <Text style={styles.subhead}>Find a new favourite, or return to an old one. For home delivery, please call the restaurant.</Text>
      </View>
      <View style={styles.search}>
        <Ionicons name="search-outline" size={18} color={theme.colors.muted} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Search dishes, flavours..." placeholderTextColor={theme.colors.muted} style={styles.input} />
        {!!query && <Pressable onPress={() => setQuery("")}><Ionicons name="close-circle" size={18} color={theme.colors.muted} /></Pressable>}
      </View>
      <View style={styles.filters}>
        <Pressable onPress={() => setDiet("all")} style={[styles.filter, diet === "all" && styles.filterActive]}><Text style={[styles.filterText, diet === "all" && styles.filterTextActive]}>All dishes</Text></Pressable>
        <Pressable onPress={() => setDiet("veg")} style={[styles.filter, diet === "veg" && styles.filterActive]}><Text style={[styles.filterText, diet === "veg" && styles.filterTextActive]}>Vegetarian</Text></Pressable>
      </View>
      <ScrollView horizontal nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.categoryScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>
        {categories.map((item) => (
          <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: item === category }} onPress={() => setCategory(item)} style={[styles.category, item === category && styles.categoryActive]}>
            <Text style={[styles.categoryText, item === category && styles.categoryTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        numColumns={2}
        columnWrapperStyle={styles.columns}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={styles.cell}>
            <DishCard
              dish={item}
              compact
              onAdd={() => addItem(item.id)}
              quantity={cartItems[item.id] || 0}
              onQuantityChange={(quantity) => setQuantity(item.id, quantity)}
              onPress={() => router.push({ pathname: "/dish/[id]", params: { id: String(item.id) } })}
            />
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No dishes found. Try another search.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.paper, paddingTop: 18 },
  heading: { paddingHorizontal: 20, paddingBottom: 12 },
  eyebrow: { color: theme.colors.orange, fontWeight: "800", fontSize: 9, letterSpacing: 1.8 },
  title: { color: theme.colors.ink, fontFamily: "serif", fontSize: 36, fontWeight: "700", marginTop: 4 },
  subhead: { color: theme.colors.muted, fontSize: 12, marginTop: 3 },
  search: { marginHorizontal: 20, marginBottom: 10, height: 46, backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 999, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 9 },
  input: { flex: 1, color: theme.colors.ink, fontSize: 12 },
  filters: { paddingHorizontal: 20, flexDirection: "row", gap: 8, marginBottom: 12 },
  filter: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: theme.colors.line },
  filterActive: { backgroundColor: theme.colors.green, borderColor: theme.colors.green },
  filterText: { color: theme.colors.muted, fontSize: 10, fontWeight: "700" },
  filterTextActive: { color: theme.colors.white },
  categoryScroll: { flexGrow: 0, flexShrink: 0, height: 54, minHeight: 54, maxHeight: 54, width: "100%" },
  categories: { flexDirection: "row", flexWrap: "nowrap", width: "100%", paddingHorizontal: 20, gap: 8, paddingTop: 2, paddingBottom: 10, alignItems: "center" },
  category: { minHeight: 38, minWidth: 68, justifyContent: "center", alignItems: "center", flexShrink: 0, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: "#D8D3C8", backgroundColor: "#FFFEFA" },
  categoryActive: { backgroundColor: theme.colors.green, borderColor: theme.colors.green },
  categoryText: { color: theme.colors.ink, fontSize: 12, lineHeight: 16, fontWeight: "800", includeFontPadding: false, flexShrink: 0, textAlign: "center" },
  categoryTextActive: { color: "#FFFFFF", fontWeight: "900" },
  list: { paddingHorizontal: 20, paddingBottom: 30 },
  columns: { justifyContent: "space-between", gap: 10 },
  cell: { width: "48.5%" },
  empty: { color: theme.colors.muted, textAlign: "center", padding: 30, fontSize: 13 }
});
