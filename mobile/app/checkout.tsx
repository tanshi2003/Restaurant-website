import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { theme } from "@/constants/theme";
import { useAuth } from "@/providers/AuthProvider";
import { supabase } from "@/lib/supabase";
import { menuItems } from "@/data/menu";
import { useCartStore } from "@/store/cart";
import { formatPrice } from "@/utils/format";

type SavedAddress = { id: string; label: string; address: string; isDefault: boolean };

export default function CheckoutScreen() {
  const { user, loading: authLoading } = useAuth();
  const cart = useCartStore((state) => state.items);
  const clearCart = useCartStore((state) => state.clearCart);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [newAddress, setNewAddress] = useState(false);
  const [addressLabel, setAddressLabel] = useState("Home");
  const [addressText, setAddressText] = useState("");
  const [locating, setLocating] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");

  const rows = useMemo(() => Object.entries(cart).map(([id, quantity]) => ({
    dish: menuItems.find((item) => item.id === Number(id)),
    quantity
  })).filter((row) => row.dish), [cart]);
  const subtotal = rows.reduce((sum, row) => sum + (row.dish?.price || 0) * row.quantity, 0);
  const delivery = rows.length ? (subtotal >= 799 ? 0 : 35) : 0;
  const total = subtotal + delivery;

  useEffect(() => {
    if (!user) return;
    const meta = user.user_metadata || {};
    const saved = (Array.isArray(meta.addresses) ? meta.addresses : [])
      .map((item: any, index: number) => ({
        id: String(item?.id || "address-" + index),
        label: String(item?.label || "Saved address"),
        address: String(item?.address || "").trim(),
        isDefault: Boolean(item?.isDefault)
      }))
      .filter((item: SavedAddress) => item.address);
    setName(String(meta.full_name || ""));
    setPhone(String(meta.phone || ""));
    setAddresses(saved);
    const preferred = saved.find((item: SavedAddress) => item.isDefault) || saved[0];
    if (preferred) {
      setSelectedAddressId(preferred.id);
      setAddressText(preferred.address);
      setNewAddress(false);
    } else {
      setSelectedAddressId("");
      setNewAddress(true);
    }
  }, [user?.id]);

  async function useCurrentLocation() {
    setLocating(true);
    setError("");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        throw new Error("Allow location access while using the app, or enter the address manually.");
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const places = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      });
      const place = places[0];
      if (!place) throw new Error("Could not detect an address. Please enter it manually.");
      const formatted = [place.name, place.street, place.district, place.city, place.region, place.postalCode]
        .filter((part, index, all) => Boolean(part) && all.indexOf(part) === index)
        .join(", ");
      setAddressText(formatted || `${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not get your location.");
    } finally {
      setLocating(false);
    }
  }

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
    const selected = addresses.find((item) => item.id === selectedAddressId);
    const finalAddress = newAddress ? addressText.trim() : (selected?.address || addressText.trim());
    if (finalAddress.length < 12) {
      setError("Enter a complete delivery address or use your current location.");
      return;
    }

    setPlacing(true);
    try {
      const nextAddresses = newAddress
        ? [
            ...addresses.map((item) => ({ ...item, isDefault: false })),
            { id: "address-" + Date.now().toString(36), label: addressLabel, address: finalAddress, isDefault: addresses.length === 0 }
          ]
        : addresses.map((item) => ({ ...item, isDefault: item.id === selectedAddressId }));

      const { data: profileData, error: profileError } = await supabase.auth.updateUser({
        data: {
          ...(user.user_metadata || {}),
          full_name: name.trim(),
          phone: phone.trim(),
          addresses: nextAddresses,
          address: finalAddress
        }
      });
      if (profileError) throw profileError;

      const items = rows.map(({ dish, quantity }) => ({
        id: dish!.id,
        quantity
      }));
      const { data, error: orderError } = await supabase.functions.invoke("restaurant-orders", {
        method: "POST",
        body: {
          customer: { name: name.trim(), phone: phone.trim(), address: finalAddress },
          items,
          paymentMethod: "cod"
        }
      });
      if (orderError) throw orderError;
      if (!data?.success || !data?.orderId) {
        throw new Error(data?.error || "The restaurant could not confirm your order.");
      }

      clearCart();
      router.replace({
        pathname: "/order-confirmation",
        params: { id: String(data.orderId), total: String(data.total ?? total) }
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
          <Text style={styles.body}>Your bag will stay saved. Sign in or create an account to add delivery details and place a COD order.</Text>
          <Pressable style={styles.primary} onPress={() => router.push("/(tabs)/account")}><Text style={styles.primaryText}>Go to account</Text></Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: "Checkout", headerShown: true, headerStyle: { backgroundColor: theme.colors.green }, headerTintColor: "#FFFFFF" }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>ALMOST AT YOUR TABLE</Text>
        <Text style={styles.title}>Delivery details</Text>
        <Text style={styles.body}>Where should we bring your order?</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Contact details</Text>
          <Text style={styles.label}>Full name</Text>
          <TextInput style={styles.field} value={name} onChangeText={setName} placeholder="Name for the order" placeholderTextColor={theme.colors.muted} autoCapitalize="words" />
          <Text style={styles.label}>Phone number</Text>
          <TextInput style={styles.field} value={phone} onChangeText={setPhone} placeholder="Delivery contact number" placeholderTextColor={theme.colors.muted} keyboardType="phone-pad" />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Delivery address</Text>
          {!newAddress && addresses.length > 0 && (
            <>
              {addresses.map((item) => (
                <Pressable key={item.id} onPress={() => setSelectedAddressId(item.id)} style={[styles.addressOption, selectedAddressId === item.id && styles.addressOptionActive]}>
                  <Ionicons name={selectedAddressId === item.id ? "radio-button-on" : "radio-button-off"} size={19} color={theme.colors.green} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.addressLabel}>{item.label}{item.isDefault ? " · Default" : ""}</Text>
                    <Text style={styles.addressText}>{item.address}</Text>
                  </View>
                </Pressable>
              ))}
            </>
          )}
          {newAddress && (
            <>
              <View style={styles.labelChoices}>
                {["Home", "Work", "Other"].map((item) => (
                  <Pressable key={item} onPress={() => setAddressLabel(item)} style={[styles.labelChoice, addressLabel === item && styles.labelChoiceActive]}>
                    <Text style={[styles.labelChoiceText, addressLabel === item && styles.labelChoiceTextActive]}>{item}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                value={addressText}
                onChangeText={setAddressText}
                placeholder="Flat / house number, street, area, city, PIN code"
                placeholderTextColor={theme.colors.muted}
                multiline
                textAlignVertical="top"
                style={[styles.field, styles.addressInput]}
              />
              <Pressable onPress={useCurrentLocation} disabled={locating} style={styles.locationButton}>
                {locating ? <ActivityIndicator color={theme.colors.green} /> : <Ionicons name="navigate-outline" size={17} color={theme.colors.green} />}
                <Text style={styles.locationText}>{locating ? "Finding your location…" : "Use my current location"}</Text>
              </Pressable>
              {addresses.length > 0 && <Pressable onPress={() => setNewAddress(false)} style={styles.linkButton}><Text style={styles.linkText}>Choose a saved address instead</Text></Pressable>}
            </>
          )}
          {!newAddress && <Pressable onPress={() => { setNewAddress(true); setAddressText(""); }} style={styles.addAddress}><Ionicons name="add-circle-outline" size={18} color={theme.colors.green} /><Text style={styles.linkText}>Deliver to a new address</Text></Pressable>}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Payment method</Text>
          <View style={styles.paymentActive}>
            <Ionicons name="cash-outline" size={22} color={theme.colors.green} />
            <View style={{ flex: 1 }}>
              <Text style={styles.paymentTitle}>Cash on Delivery</Text>
              <Text style={styles.paymentNote}>Pay in cash when your order arrives</Text>
            </View>
            <Ionicons name="checkmark-circle" size={20} color={theme.colors.green} />
          </View>
          <View style={styles.paymentDisabled}>
            <Ionicons name="card-outline" size={21} color={theme.colors.muted} />
            <View style={{ flex: 1 }}>
              <Text style={styles.paymentTitleMuted}>UPI, cards and wallets</Text>
              <Text style={styles.paymentNote}>Online payments are coming soon</Text>
            </View>
            <Text style={styles.comingSoon}>COMING SOON</Text>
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
          <View style={styles.summaryLine}><Text style={styles.summaryLabel}>Subtotal</Text><Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text></View>
          <View style={styles.summaryLine}><Text style={styles.summaryLabel}>Delivery</Text><Text style={styles.summaryValue}>{delivery ? formatPrice(delivery) : "FREE"}</Text></View>
          <View style={styles.summaryLine}><Text style={styles.totalLabel}>Total to pay on delivery</Text><Text style={styles.totalValue}>{formatPrice(total)}</Text></View>
          <Text style={styles.deliveryNote}>{subtotal >= 799 ? "Free delivery applied" : "Free delivery on orders of ₹799 or more"}</Text>
        </View>

        {!!error && <Text style={styles.error}>{error}</Text>}
        <Pressable onPress={placeOrder} disabled={placing || !rows.length} style={[styles.placeButton, (placing || !rows.length) && styles.disabled]}>
          {placing ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.placeText}>Place COD order · {formatPrice(total)}</Text>}
        </Pressable>
        <Text style={styles.footnote}>No online payment is taken. You will pay the delivery partner in cash.</Text>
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
  field: { minHeight: 44, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 10, backgroundColor: theme.colors.paper, color: theme.colors.ink, paddingHorizontal: 12, marginBottom: 11, fontSize: 12 },
  addressInput: { minHeight: 88, paddingTop: 11 },
  addressOption: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 11, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 12, marginBottom: 8, backgroundColor: theme.colors.paper },
  addressOptionActive: { borderColor: theme.colors.green, backgroundColor: theme.colors.greenSoft },
  addressLabel: { color: theme.colors.ink, fontSize: 11, fontWeight: "800" },
  addressText: { color: theme.colors.muted, fontSize: 10, lineHeight: 15, marginTop: 3 },
  labelChoices: { flexDirection: "row", gap: 7, marginBottom: 10 },
  labelChoice: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: theme.colors.line },
  labelChoiceActive: { backgroundColor: theme.colors.greenSoft, borderColor: theme.colors.green },
  labelChoiceText: { color: theme.colors.muted, fontSize: 10, fontWeight: "700" },
  labelChoiceTextActive: { color: theme.colors.green },
  locationButton: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  locationText: { color: theme.colors.green, fontSize: 11, fontWeight: "800" },
  linkButton: { paddingVertical: 9, alignSelf: "flex-start" },
  linkText: { color: theme.colors.green, fontSize: 11, fontWeight: "800" },
  addAddress: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 6 },
  paymentActive: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: theme.colors.greenSoft, padding: 13, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.green, marginBottom: 9 },
  paymentDisabled: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: theme.colors.paper, padding: 13, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.line, opacity: 0.82 },
  paymentTitle: { color: theme.colors.greenDark, fontSize: 12, fontWeight: "900" },
  paymentTitleMuted: { color: theme.colors.ink, fontSize: 11, fontWeight: "800" },
  paymentNote: { color: theme.colors.muted, fontSize: 10, marginTop: 3 },
  comingSoon: { color: theme.colors.orange, fontSize: 8, fontWeight: "900", letterSpacing: 0.4 },
  summaryLine: { flexDirection: "row", justifyContent: "space-between", gap: 10, paddingVertical: 6 },
  summaryLabel: { flex: 1, color: theme.colors.muted, fontSize: 11 },
  summaryValue: { color: theme.colors.ink, fontSize: 11, fontWeight: "700" },
  separator: { borderTopWidth: 1, borderTopColor: theme.colors.line, marginVertical: 7 },
  totalLabel: { color: theme.colors.ink, fontWeight: "900", fontSize: 12 },
  totalValue: { color: theme.colors.green, fontWeight: "900", fontSize: 15 },
  deliveryNote: { color: theme.colors.muted, fontSize: 9, marginTop: 7 },
  error: { color: theme.colors.danger, backgroundColor: "#FBEAE7", padding: 12, borderRadius: 11, fontSize: 11, lineHeight: 16, marginTop: 13 },
  placeButton: { backgroundColor: theme.colors.green, borderRadius: 999, padding: 16, alignItems: "center", marginTop: 17, minHeight: 50, justifyContent: "center" },
  placeText: { color: theme.colors.white, fontWeight: "900", fontSize: 12 },
  disabled: { opacity: 0.5 },
  primary: { backgroundColor: theme.colors.green, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 13, marginTop: 15 },
  primaryText: { color: theme.colors.white, fontWeight: "800", fontSize: 11 },
  footnote: { textAlign: "center", color: theme.colors.muted, fontSize: 9, lineHeight: 14, marginTop: 10 }
});
