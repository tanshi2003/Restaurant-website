import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "@/constants/theme";
import type { MenuDish } from "@/types/menu";
import { formatPrice, imageUrl } from "@/utils/format";

type Props = {
  dish: MenuDish;
  onPress?: () => void;
  onAdd: () => void;
  onQuantityChange?: (quantity: number) => void;
  quantity?: number;
  compact?: boolean;
};

export function DishCard({ dish, onPress, onAdd, onQuantityChange, quantity = 0, compact = false }: Props) {
  const quantityControls = quantity > 0 && onQuantityChange;

  return (
    <Pressable onPress={onPress} style={[styles.card, compact && styles.compact]}>
      <Image
        source={{ uri: imageUrl(dish.image) }}
        style={[styles.image, compact && styles.compactImage]}
        contentFit="cover"
        transition={180}
      />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text numberOfLines={2} style={styles.title}>{dish.name}</Text>
          <Text style={styles.price}>{formatPrice(dish.price)}</Text>
        </View>
        {!compact && (
          <Text numberOfLines={2} style={styles.description}>{dish.description}</Text>
        )}
        <View style={styles.footer}>
          <Text style={styles.diet}>
            {dish.diet === "unknown" ? "Check with kitchen" : dish.diet === "nonveg" ? "● Non-vegetarian" : "● Vegetarian"}
          </Text>
          {quantityControls ? (
            <View style={styles.quantityControl}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Decrease " + dish.name}
                onPress={(event) => { event.stopPropagation(); onQuantityChange(Math.max(0, quantity - 1)); }}
                style={styles.quantityButton}
              >
                <Text style={styles.quantityButtonText}>−</Text>
              </Pressable>
              <Text style={styles.quantityValue}>{quantity}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Increase " + dish.name}
                onPress={(event) => { event.stopPropagation(); onQuantityChange(Math.min(30, quantity + 1)); }}
                style={styles.quantityButton}
              >
                <Text style={styles.quantityButtonText}>+</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={(event) => { event.stopPropagation(); onAdd(); }} style={styles.addButton}>
              <Text style={styles.addText}>Add +</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.white,
    borderColor: theme.colors.line,
    borderWidth: 1,
    borderRadius: theme.radius.lg,
    overflow: "hidden",
    marginBottom: 14
  },
  compact: { marginBottom: 0 },
  image: { width: "100%", height: 164, backgroundColor: theme.colors.paperDeep },
  compactImage: { height: 118 },
  body: { padding: 14 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  title: { flex: 1, color: theme.colors.ink, fontSize: 15, fontWeight: "700", lineHeight: 20 },
  price: { color: theme.colors.green, fontSize: 13, fontWeight: "800" },
  description: { color: theme.colors.muted, fontSize: 11, lineHeight: 16, marginTop: 7, minHeight: 32 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  diet: { color: theme.colors.muted, fontSize: 10 },
  quantityControl: { flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: theme.colors.greenSoft, borderRadius: 999, paddingHorizontal: 5, paddingVertical: 4 },
  quantityButton: { width: 25, height: 25, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.green },
  quantityButtonText: { color: theme.colors.white, fontWeight: "900", fontSize: 16, lineHeight: 19 },
  quantityValue: { color: theme.colors.green, fontSize: 12, fontWeight: "900", minWidth: 10, textAlign: "center" },
  addButton: { backgroundColor: theme.colors.greenSoft, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  addText: { color: theme.colors.green, fontWeight: "800", fontSize: 11 }
});
