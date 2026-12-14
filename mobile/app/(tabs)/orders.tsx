import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { theme } from "@/constants/theme";
import { useAuth } from "@/providers/AuthProvider";
import { supabase } from "@/lib/supabase";
import { formatPrice } from "@/utils/format";

type OrderItem = { item_name: string; quantity: number; unit_price: number; line_total: number };
type Order = {
  id: string;
  created_at: string;
  order_status: string;
  payment_status: string;
  payment_method: string;
  order_type?: string;
  table_number?: string | null;
  total: number;
  order_items: OrderItem[] | null;
};

export default function OrdersScreen() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    const { data, error: requestError } = await supabase.functions.invoke("restaurant-orders", { method: "GET" });
    if (requestError) {
      setError(requestError.message || "Your order history could not be loaded.");
    } else {
      setOrders(Array.isArray(data?.orders) ? data.orders : []);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (user) loadOrders();
    else setOrders([]);
  }, [user?.id, loadOrders]);

  if (authLoading) return <View style={styles.center}><ActivityIndicator color={theme.colors.green} /></View>;

  if (!user) {
    return (
      <View style={styles.screen}>
        <View style={styles.heading}><Text style={styles.eyebrow}>YOUR TABLE, YOUR ACCOUNT</Text><Text style={styles.title}>Your orders</Text></View>
        <View style={styles.empty}>
          <Ionicons name="receipt-outline" size={40} color={theme.colors.green} />
          <Text style={styles.emptyTitle}>Sign in to see your orders</Text>
          <Text style={styles.body}>Your order history stays private to your account.</Text>
          <Pressable onPress={() => router.push("/(tabs)/account")} style={styles.button}><Text style={styles.buttonText}>Go to account</Text></Pressable>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadOrders} tintColor={theme.colors.green} />}
    >
      <Text style={styles.eyebrow}>A LITTLE SOMETHING TO REMEMBER</Text>
      <Text style={styles.title}>Your orders</Text>
      <Text style={styles.body}>Your recent Saffron & Stone orders, all in one place.</Text>
      {loading && orders.length === 0 ? <ActivityIndicator color={theme.colors.green} style={{ marginTop: 28 }} /> : null}
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!loading && !error && orders.length === 0 && (
        <View style={styles.empty}>
          <Ionicons name="receipt-outline" size={40} color={theme.colors.green} />
          <Text style={styles.emptyTitle}>No orders yet</Text>
          <Text style={styles.body}>Your first favourite is waiting in the menu.</Text>
          <Pressable onPress={() => router.push("/(tabs)/menu")} style={styles.button}><Text style={styles.buttonText}>Explore menu</Text></Pressable>
        </View>
      )}
      {orders.map((order) => (
        <View key={order.id} style={styles.orderCard}>
          <View style={styles.orderTop}>
            <View><Text style={styles.orderId}>Order #{order.id.slice(-8).toUpperCase()}</Text><Text style={styles.date}>{new Date(order.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</Text></View>
            <Text style={styles.status}>{String(order.order_status || "received").replace(/_/g, " ")}</Text>
          </View>
          {!!order.table_number && <Text style={styles.date}>Table {order.table_number}</Text>}
          <Text style={styles.items}>{(order.order_items || []).map((item) => item.quantity + " × " + item.item_name).join(", ") || "Order details"}</Text>
          <View style={styles.orderBottom}><Text style={styles.payment}>{order.payment_method === "counter" ? "Pay at reception counter" : order.payment_method === "cod" ? "Cash on delivery (previous order)" : "Online payment not collected"}</Text><Text style={styles.total}>{formatPrice(order.total)}</Text></View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.paper },
  content: { padding: 22, paddingBottom: 35 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.paper },
  heading: { padding: 22 },
  eyebrow: { color: theme.colors.orange, fontSize: 9, fontWeight: "800", letterSpacing: 1.6 },
  title: { color: theme.colors.ink, fontFamily: "serif", fontSize: 36, fontWeight: "700", marginTop: 5 },
  body: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 5 },
  empty: { margin: 22, padding: 28, borderRadius: theme.radius.lg, backgroundColor: theme.colors.white, borderColor: theme.colors.line, borderWidth: 1, alignItems: "center" },
  emptyTitle: { color: theme.colors.ink, fontFamily: "serif", fontSize: 22, fontWeight: "700", marginTop: 12, textAlign: "center" },
  button: { backgroundColor: theme.colors.green, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, marginTop: 15 },
  buttonText: { color: theme.colors.white, fontWeight: "800", fontSize: 11 },
  error: { color: theme.colors.danger, backgroundColor: "#FBEAE7", padding: 12, borderRadius: 12, marginTop: 15, fontSize: 12 },
  orderCard: { padding: 16, backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.line, borderRadius: theme.radius.lg, marginTop: 13 },
  orderTop: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  orderId: { fontSize: 13, fontWeight: "800", color: theme.colors.ink },
  date: { color: theme.colors.muted, fontSize: 10, marginTop: 4 },
  status: { color: theme.colors.green, backgroundColor: theme.colors.greenSoft, overflow: "hidden", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6, alignSelf: "flex-start", textTransform: "capitalize", fontSize: 9, fontWeight: "800" },
  items: { color: theme.colors.ink, fontSize: 12, lineHeight: 19, marginTop: 14 },
  orderBottom: { borderTopWidth: 1, borderTopColor: theme.colors.line, marginTop: 13, paddingTop: 12, flexDirection: "row", justifyContent: "space-between", gap: 12 },
  payment: { color: theme.colors.muted, fontSize: 10 },
  total: { color: theme.colors.green, fontSize: 13, fontWeight: "900" }
});
