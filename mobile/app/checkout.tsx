import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/constants/theme";
import { useAuth } from "@/providers/AuthProvider";
import { supabase } from "@/lib/supabase";
import { menuItems } from "@/data/menu";
import { useCartStore } from "@/store/cart";
import { formatPrice } from "@/utils/format";

export default function CheckoutScreen() {
  const { user, loading: authLoading } = useAuth();
  const cart = useCartStore((state) => state.items);
  const clearCart = useCartStore((state) => state.clearCart);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [tableNumber, setTableNumber] = useState("");
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");

  const rows = useMemo(() => Object.entries(cart).map(([id, quantity]) => ({
    dish: menuItems.find((item) => item.id === Number(id)),
    quantity
  })).filter((row) => row.dish), [cart]);
  const subtotal = rows.reduce((sum, row) => sum + (row.dish?.price || 0) * row.quantity, 0);

  useEffect(() => {
    if (!user) return;
    const meta = user.user_metadata || {};
    setName(String(meta.full_name || ""));
    setPhone(String(meta.phone || ""));
  }, [user?.id]);

  async function placeOrder() {
    setError("");
    if (!user) {
      router.push("/(tabs)/account");
      return;
    }
    if (!rows.length) {
      setError("Your bag is empty. Add a dish before placing an order.");
      return;
    }
    const digits = phone.replace(/\D/g, "");
    if (name.trim().length < 2 || digits.length < 10 || digits.length > 15) {
      setError("Enter your name and a valid phone number with 10 to 15 digits.");
      return;
    }

    setPlacing(true);
    try {
      const { error: profileError } = await supabase.auth.updateUser({
        data: {
          ...(user.user_metadata || {}),
          full_name: name.trim(),
          phone: phone.trim()
        }
      });
      if (profileError) throw profileError;

      const items = rows.map(({ dish, quantity }) => ({ id: dish!.id, quantity }));
      const { data, error: orderError } = await supabase.functions.invoke("restaurant-orders", {
        method: "POST",
        body: {
          customer: { name: name.trim(), phone: phone.trim() },
          orderType: "dine_in",
          tableNumber: tableNumber.trim(),
          items,
          paymentMethod: "counter"
        }
      });
      if (orderError) throw orderError;
      if (!data?.success || !data?.orderId) {
        throw new Error(data?.error || "The restaurant could not confirm your order.");
      }

      clearCart();
      router.replace({
        pathname: "/order-confirmation",
        params: {
          id: String(data.orderId),
          total: String(data.total ?? subtotal),
          tableNumber: String(data.tableNumber || tableNumber.trim())
        }
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your order could not be placed. Please try again.");
      setPlacing(false);
    }
  }

  if (authLoading) {
    return <View style={styles.center}><ActivityIndicator color={theme.colors.green} /></View>;
  }

  if (!user) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: "Checkout", headerShown: true, headerStyle: { backgroundColor: theme.colors.green }, headerTintColor: "#FFFFFF" }} />
        <View style={styles.guestCard}>
          <Ionicons name="person-circle-outline" size={42} color={theme.colors.green} />
          <Text style={styles.title}>Sign in to continue</Text>
          <Text style={styles.body}>Your bag will stay saved. Sign in or create an account to place a dine-in order and pay at reception.</Text>
          <Pressable style={styles.primary} onPress={() => router.push("/(tabs)/account")}><Text style={styles.primaryText}>Go to account</Text></Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: "Dine-in order", headerShown: true, headerStyle: { backgroundColor: theme.colors.green }, headerTintColor: "#FFFFFF" }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>ALMOST READY</Text>
        <Text style={styles.title}>Your dine-in order</Text>
        <Text style={styles.body}>Add your details, place the order and pay at the reception counter.</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Contact details</Text>
          <Text style={styles.label}>Full name</Text>
          <TextInput style={styles.field} value={name} onChangeText={setName} placeholder="Name for the order" placeholderTextColor={theme.colors.muted} autoCapitalize="words" />
          <Text style={styles.label}>Phone number</Text>
          <TextInput style={styles.field} value={phone} onChangeText={setPhone} placeholder="10 to 15 digits" placeholderTextColor={theme.colors.muted} keyboardType="phone-pad" />
          <Text style={styles.label}>Table number <Text style={styles.optional}>(optional)</Text></Text>
          <TextInput style={styles.field} value={tableNumber} onChangeText={setTableNumber} placeholder="Enter your table number, if seated" placeholderTextColor={theme.colors.muted} maxLength={20} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Payment at the counter</Text>
          <View style={styles.paymentActive}>
            <Ionicons name="storefront-outline" size={23} color={theme.colors.green} />
            <View style={{ flex: 1 }}>
              <Text style={styles.paymentTitle}>Pay at reception</Text>
              <Text style={styles.paymentNote}>No payment is taken in the app. Settle your bill at the restaurant counter.</Text>
            </View>
            <Ionicons name="checkmark-circle" size={20} color={theme.colors.green} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Order summary</Text>
          {rows.map(({ dish, quantity }) => dish && (
            <View key={dish.id} style={styles.summaryLine}>
              <Text style={styles.summaryLabel}>{quantity} × {dish.name}</Text>
              <Text style={styles.summaryValue}>{formatPrice(dish.price * quantity)}</Text>
            </View>
          ))}
          <View style={styles.separator} />
          <View style={styles.summaryLine}><Text style={styles.totalLabel}>Total at reception</Text><Text style={styles.totalValue}>{formatPrice(subtotal)}</Text></View>
          <Text style={styles.note}>No delivery fee is added to dine-in orders.</Text>
        </View>

        <View style={styles.homeDelivery}>
          <Ionicons name="call-outline" size={17} color={theme.colors.green} />
          <Text style={styles.homeDeliveryText}>For home delivery, please call the restaurant.</Text>
        </View>

        {!!error && <Text style={styles.error}>{error}</Text>}
        <Pressable onPress={placeOrder} disabled={placing || !rows.length} style={[styles.placeButton, (placing || !rows.length) && styles.disabled]}>
          {placing ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.placeText}>Place dine-in order · {formatPrice(subtotal)}</Text>}
        </Pressable>
        <Text style={styles.footnote}>After placing your order, show the order reference at reception and pay there.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.paper },
  content: { padding: 20, paddingBottom: 38 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.paper },
  guestCard: { flex: 1, justifyContent: "center", alignItems: "center", padding: 26 },
  eyebrow: { color: theme.colors.orange, fontSize: 9, fontWeight: "900", letterSpacing: 1.6 },
  title: { color: theme.colors.ink, fontFamily: "serif", fontSize: 31, fontWeight: "700", marginTop: 6 },
  body: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 7, marginBottom: 16 },
  card: { backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.lg, padding: 16, marginTop: 13 },
  cardTitle: { color: theme.colors.ink, fontFamily: "serif", fontSize: 19, fontWeight: "700", marginBottom: 11 },
  label: { color: theme.colors.muted, fontSize: 10, fontWeight: "800", marginBottom: 5 },
  optional: { color: theme.colors.muted, fontWeight: "500" },
  field: { minHeight: 44, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 10, backgroundColor: theme.colors.paper, color: theme.colors.ink, paddingHorizontal: 12, marginBottom: 11, fontSize: 12 },
  paymentActive: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: theme.colors.greenSoft, padding: 13, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.green },
  paymentTitle: { color: theme.colors.greenDark, fontSize: 12, fontWeight: "900" },
  paymentNote: { color: theme.colors.muted, fontSize: 10, lineHeight: 15, marginTop: 3 },
  summaryLine: { flexDirection: "row", justifyContent: "space-between", gap: 10, paddingVertical: 6 },
  summaryLabel: { flex: 1, color: theme.colors.muted, fontSize: 11 },
  summaryValue: { color: theme.colors.ink, fontSize: 11, fontWeight: "700" },
  separator: { borderTopWidth: 1, borderTopColor: theme.colors.line, marginVertical: 7 },
  totalLabel: { color: theme.colors.ink, fontWeight: "900", fontSize: 12 },
  totalValue: { color: theme.colors.green, fontWeight: "900", fontSize: 15 },
  note: { color: theme.colors.muted, fontSize: 9, marginTop: 7 },
  homeDelivery: { flexDirection: "row", alignItems: "center", gap: 9, padding: 13, marginTop: 13, borderRadius: 12, backgroundColor: theme.colors.greenSoft },
  homeDeliveryText: { flex: 1, color: theme.colors.greenDark, fontSize: 11, fontWeight: "700" },
  error: { color: theme.colors.danger, backgroundColor: "#FBEAE7", padding: 12, borderRadius: 11, fontSize: 11, lineHeight: 16, marginTop: 13 },
  placeButton: { backgroundColor: theme.colors.green, borderRadius: 999, padding: 16, alignItems: "center", marginTop: 17, minHeight: 50, justifyContent: "center" },
  placeText: { color: theme.colors.white, fontWeight: "900", fontSize: 12 },
  disabled: { opacity: 0.5 },
  primary: { backgroundColor: theme.colors.green, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 13, marginTop: 15 },
  primaryText: { color: theme.colors.white, fontWeight: "800", fontSize: 11 },
  footnote: { textAlign: "center", color: theme.colors.muted, fontSize: 9, lineHeight: 14, marginTop: 10 }
});
