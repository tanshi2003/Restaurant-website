import { Link, router } from "expo-router";
import { Image } from "expo-image";
import { ScrollView, StyleSheet, Text, View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/constants/theme";
import { DishCard } from "@/components/DishCard";
import { menuItems } from "@/data/menu";
import { useCartStore } from "@/store/cart";
import { formatPrice } from "@/utils/format";

const heroImage = "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=1200&q=85";
const featured = [20, 39, 67, 1028].map((id) => menuItems.find((dish) => dish.id === id)).filter(Boolean);

export default function HomeScreen() {
  const addItem = useCartStore((state) => state.addItem);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const cartItems = useCartStore((state) => state.items);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.nav}>
        <Text style={styles.brand}>saffron<Text style={styles.amp}>&</Text>stone.</Text>
        <View style={styles.navActions}>
          <Pressable onPress={() => router.push("/(tabs)/bag")} style={styles.iconButton}>
            <Ionicons name="bag-handle-outline" size={19} color={theme.colors.green} />
          </Pressable>
        </View>
      </View>

      <View style={styles.announcement}><Text style={styles.announcementText}>DINE-IN ORDERS · PAY AT RECEPTION</Text></View>

      <View style={styles.hero}>
        <View style={styles.heroText}>
          <Text style={styles.eyebrow}>A MODERN INDIAN KITCHEN · FRESHLY MADE</Text>
          <Text style={styles.heading}>Good food.{"\n"}<Text style={styles.headingAccent}>Good mood.</Text>{"\n"}Always.</Text>
          <Text style={styles.subhead}>Comforting favourites, seasonal plates and little surprises from our kitchen. For home delivery, please call the restaurant.</Text>
          <View style={styles.ctaRow}>
            <Pressable style={styles.primaryButton} onPress={() => router.push("/(tabs)/menu")}>
              <Text style={styles.primaryText}>Explore menu ↗</Text>
            </Pressable>
            <Link href="/olive" style={styles.secondaryButton}>Ask Olive ↗</Link>
          </View>
          <Text style={styles.meta}>313 dishes & drinks  ·  11 collections  ·  A little joy in every bite</Text>
        </View>
        <Image source={{ uri: heroImage }} style={styles.heroImage} contentFit="cover" transition={250} />
        <View style={styles.stamp}><Text style={styles.stampText}>made with{"\n"}love & a{"\n"}pinch of joy</Text></View>
      </View>

      <View style={styles.sectionHead}>
        <View><Text style={styles.eyebrow}>FROM OUR KITCHEN TO YOUR TABLE</Text><Text style={styles.sectionTitle}>Made to make you happy</Text></View>
        <Text style={styles.sectionIntro}>Thoughtful ingredients, big flavours and feel-good favourites.</Text>
      </View>

      <View style={styles.featuredHeader}>
        <Text style={styles.featuredTitle}>A few favourites</Text>
        <Link href="/(tabs)/menu" style={styles.viewAll}>View menu ↗</Link>
      </View>
      <View style={styles.featuredGrid}>
        {featured.map((dish) => dish ? (
          <View key={dish.id} style={styles.featuredCell}>
            <DishCard dish={dish} compact quantity={cartItems[dish.id] || 0} onQuantityChange={(quantity) => setQuantity(dish.id, quantity)} onAdd={() => addItem(dish.id)} onPress={() => router.push({ pathname: "/dish/[id]", params: { id: String(dish.id) } })} />
          </View>
        ) : null)}
      </View>

      <View style={styles.oliveCard}>
        <View style={styles.oliveIcon}><Ionicons name="sparkles" size={20} color={theme.colors.white} /></View>
        <Text style={styles.oliveTitle}>Meet Olive 🌿</Text>
        <Text style={styles.oliveBody}>Not sure what you're craving? Ask our food guide to find something lovely.</Text>
        <Link href="/olive" asChild><Pressable style={styles.oliveLink}><Text style={styles.oliveLinkText}>Chat with Olive ↗</Text></Pressable></Link>
      </View>
      <Text style={styles.footer}>Saffron & Stone · The modern Indian kitchen</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.paper },
  content: { paddingBottom: 35 },
  nav: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 15, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { color: theme.colors.ink, fontFamily: "serif", fontSize: 25, fontWeight: "700", letterSpacing: -0.8 },
  amp: { color: theme.colors.orange },
  navActions: { flexDirection: "row", gap: 9 },
  iconButton: { height: 40, width: 40, alignItems: "center", justifyContent: "center", borderRadius: 50, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.white },
  announcement: { backgroundColor: theme.colors.green, paddingVertical: 9, paddingHorizontal: 14 },
  announcementText: { color: theme.colors.white, textAlign: "center", fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  hero: { paddingHorizontal: 22, paddingTop: 27, paddingBottom: 22 },
  heroText: { zIndex: 1 },
  eyebrow: { color: theme.colors.orange, fontSize: 9, fontWeight: "800", letterSpacing: 1.7, lineHeight: 16 },
  heading: { color: theme.colors.ink, fontFamily: "serif", fontSize: 48, lineHeight: 52, fontWeight: "600", letterSpacing: -1.8, marginTop: 10 },
  headingAccent: { color: theme.colors.green, fontStyle: "italic" },
  subhead: { color: theme.colors.muted, fontSize: 13, lineHeight: 20, marginTop: 13, maxWidth: 320 },
  ctaRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 9, marginTop: 18 },
  primaryButton: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: theme.colors.green },
  secondaryButton: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: theme.colors.line, color: theme.colors.green, fontSize: 11, fontWeight: "800", overflow: "hidden" },
  primaryText: { color: theme.colors.white, fontWeight: "800", fontSize: 11 },
  meta: { color: theme.colors.muted, fontSize: 10, marginTop: 18 },
  heroImage: { height: 244, width: "100%", borderRadius: 100, marginTop: 22, backgroundColor: theme.colors.paperDeep },
  stamp: { position: "absolute", right: 35, bottom: 35, height: 86, width: 86, borderRadius: 60, backgroundColor: theme.colors.orange, alignItems: "center", justifyContent: "center", transform: [{ rotate: "-10deg" }] },
  stampText: { color: theme.colors.white, textAlign: "center", fontFamily: "serif", fontSize: 12, lineHeight: 14, fontWeight: "700" },
  sectionHead: { paddingHorizontal: 22, paddingTop: 26, paddingBottom: 15 },
  sectionTitle: { color: theme.colors.ink, fontFamily: "serif", fontSize: 29, lineHeight: 35, marginTop: 5 },
  sectionIntro: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 7 },
  featuredHeader: { paddingHorizontal: 22, marginTop: 10, marginBottom: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  featuredTitle: { color: theme.colors.ink, fontWeight: "800", fontSize: 16 },
  viewAll: { color: theme.colors.green, fontWeight: "800", fontSize: 11 },
  featuredGrid: { paddingHorizontal: 22, flexDirection: "row", flexWrap: "wrap", gap: 12 },
  featuredCell: { width: "48%" },
  oliveCard: { margin: 22, padding: 20, backgroundColor: theme.colors.greenSoft, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: "#D7E2D4" },
  oliveIcon: { width: 38, height: 38, borderRadius: 20, backgroundColor: theme.colors.green, alignItems: "center", justifyContent: "center" },
  oliveTitle: { color: theme.colors.ink, fontFamily: "serif", fontSize: 23, fontWeight: "700", marginTop: 11 },
  oliveBody: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 6 },
  oliveLink: { alignSelf: "flex-start", paddingHorizontal: 15, paddingVertical: 10, borderRadius: 50, backgroundColor: theme.colors.green, marginTop: 13 },
  oliveLinkText: { color: theme.colors.white, fontWeight: "800", fontSize: 11 },
  footer: { textAlign: "center", fontSize: 10, color: theme.colors.muted, marginTop: 10 }
});
