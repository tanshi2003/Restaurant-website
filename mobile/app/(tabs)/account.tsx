import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { router } from "expo-router";
import { theme } from "@/constants/theme";
import { useAuth } from "@/providers/AuthProvider";
import { supabase } from "@/lib/supabase";

type SavedAddress = {
  id: string;
  label: string;
  address: string;
  isDefault: boolean;
};

function cleanAddresses(value: unknown): SavedAddress[] {
  const input = Array.isArray(value) ? value : [];
  const addresses = input.map((item: any, index) => ({
    id: String(item?.id || "address-" + index),
    label: String(item?.label || "Saved address").trim().slice(0, 30) || "Saved address",
    address: String(item?.address || "").trim(),
    isDefault: Boolean(item?.isDefault)
  })).filter((item) => item.address);
  if (addresses.length && !addresses.some((item) => item.isDefault)) addresses[0].isDefault = true;
  const defaultIndex = addresses.findIndex((item) => item.isDefault);
  return addresses.map((item, index) => ({ ...item, isDefault: index === defaultIndex }));
}

export default function AccountScreen() {
  const { user, loading } = useAuth();
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [authError, setAuthError] = useState("");
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressLabel, setAddressLabel] = useState("Home");
  const [addressText, setAddressText] = useState("");
  const [makeDefault, setMakeDefault] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    setName(user?.user_metadata?.full_name || "");
    setPhone(user?.user_metadata?.phone || "");
    setAddresses(cleanAddresses(user?.user_metadata?.addresses));
  }, [user?.id, user?.user_metadata?.updated_at]);

  const displayName = useMemo(() => user?.user_metadata?.full_name || user?.email || "Saffron & Stone customer", [user]);

  async function signIn() {
    setAuthNotice("");
    setAuthError("");
    if (!email.trim() || !password) {
      setAuthError("Enter your email address and password.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setAuthError(error.message);
      return;
    }
    setPassword("");
    router.replace("/(tabs)");
  }

  async function signUp() {
    setAuthNotice("");
    setAuthError("");
    const phoneDigits = phone.replace(/\D/g, "");
    if (name.trim().length < 2 || !email.trim() || password.length < 8) {
      setAuthError("Enter your name, email and a password with at least 8 characters.");
      return;
    }
    if (phoneDigits && (phoneDigits.length < 10 || phoneDigits.length > 15)) {
      setAuthError("Enter a valid phone number with 10 to 15 digits.");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim(), phone: phone.trim() } }
    });
    if (!error && data.session) {
      await supabase.auth.signOut({ scope: "local" });
    }
    setBusy(false);
    if (error) {
      setAuthError(error.message);
      return;
    }
    setAuthMode("signin");
    setPassword("");
    setAuthNotice(data.session
      ? "Your account has been created. Sign in below with your new details."
      : "Your account request is saved. Confirm your email, then sign in below.");
  }

  async function saveProfile() {
    if (name.trim().length < 2) {
      Alert.alert("Check your name", "Please enter your full name.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({
      data: { ...(user?.user_metadata || {}), full_name: name.trim(), phone: phone.trim() }
    });
    setBusy(false);
    Alert.alert(error ? "Could not save" : "Profile updated", error?.message || "Your details have been saved.");
  }

  function openNewAddress() {
    setEditingAddressId(null);
    setAddressLabel("Home");
    setAddressText("");
    setMakeDefault(addresses.length === 0);
    setAddressFormOpen(true);
  }

  function openEditAddress(address: SavedAddress) {
    setEditingAddressId(address.id);
    setAddressLabel(address.label);
    setAddressText(address.address);
    setMakeDefault(address.isDefault);
    setAddressFormOpen(true);
  }

  async function useCurrentLocation() {
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Location permission needed", "Allow location access while using the app to fill your delivery address. You can also type the address manually.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const places = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      });
      const place = places[0];
      if (!place) throw new Error("We could not turn your location into an address. Please enter it manually.");
      const line = [place.name, place.street, place.district, place.city, place.region, place.postalCode]
        .filter((part, index, all) => Boolean(part) && all.indexOf(part) === index)
        .join(", ");
      setAddressText(line || `${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)}`);
    } catch (error) {
      Alert.alert("Could not get your location", error instanceof Error ? error.message : "Please enter your delivery address manually.");
    } finally {
      setLocating(false);
    }
  }

  async function persistAddresses(nextAddresses: SavedAddress[]) {
    if (!user) return;
    const clean = cleanAddresses(nextAddresses);
    const primary = clean.find((item) => item.isDefault);
    const { data, error } = await supabase.auth.updateUser({
      data: {
        ...(user.user_metadata || {}),
        addresses: clean,
        address: primary?.address || ""
      }
    });
    if (error) throw error;
    setAddresses(clean);
    if (data.user) {
      setName(data.user.user_metadata?.full_name || name);
    }
  }

  async function saveAddress() {
    const address = addressText.trim();
    if (address.length < 12) {
      Alert.alert("Complete your address", "Add your house or flat number, street and area so the delivery team can find you.");
      return;
    }
    if (!user) return;
    setBusy(true);
    const existing = addresses;
    const id = editingAddressId || "address-" + Date.now().toString(36);
    const nextRaw = [
      ...existing.filter((item) => item.id !== id).map((item) => ({
        ...item,
        isDefault: makeDefault ? false : item.isDefault
      })),
      { id, label: addressLabel.trim() || "Saved address", address, isDefault: makeDefault || existing.length === 0 }
    ];
    const normalized = cleanAddresses(nextRaw);
    try {
      await persistAddresses(normalized);
      setAddressFormOpen(false);
      Alert.alert("Address saved", "Your delivery address is ready to use.");
    } catch (error) {
      Alert.alert("Could not save address", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function setDefaultAddress(id: string) {
    setBusy(true);
    try {
      await persistAddresses(addresses.map((item) => ({ ...item, isDefault: item.id === id })));
    } catch (error) {
      Alert.alert("Could not update address", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function removeAddress(id: string) {
    Alert.alert("Remove saved address?", "This address will be removed from your account.", [
      { text: "Keep address", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            const remaining = addresses.filter((item) => item.id !== id);
            if (remaining.length && !remaining.some((item) => item.isDefault)) remaining[0].isDefault = true;
            await persistAddresses(remaining);
          } catch (error) {
            Alert.alert("Could not remove address", error instanceof Error ? error.message : "Please try again.");
          } finally {
            setBusy(false);
          }
        }
      }
    ]);
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert("Sign out failed", error.message);
  }

  async function sendPasswordReset() {
    if (!user?.email) return;
    const { error } = await supabase.auth.resetPasswordForEmail(user.email);
    Alert.alert(error ? "Could not send link" : "Check your inbox", error?.message || "Password reset instructions have been sent.");
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color={theme.colors.green} /></View>;

  if (user) {
    const meta = user.user_metadata || {};
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>A PLACE AT OUR TABLE</Text>
        <Text style={styles.title}>Your account</Text>
        <Text style={styles.subtitle}>Manage your profile, delivery addresses and account security.</Text>

        <View style={styles.profile}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text></View>
          <View style={{ flex: 1 }}><Text style={styles.profileName}>{displayName}</Text><Text style={styles.email}>{user.email}</Text></View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Profile details</Text>
          <Text style={styles.label}>Full name</Text>
          <TextInput style={styles.field} value={name} onChangeText={setName} placeholder="Your full name" placeholderTextColor={theme.colors.muted} autoCapitalize="words" />
          <Text style={styles.label}>Phone number</Text>
          <TextInput style={styles.field} value={phone} onChangeText={setPhone} placeholder="Mobile number" placeholderTextColor={theme.colors.muted} keyboardType="phone-pad" />
          <Pressable onPress={saveProfile} disabled={busy} style={[styles.primary, busy && styles.disabled]}><Text style={styles.primaryText}>{busy ? "Saving…" : "Save profile"}</Text></Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.addressHeader}>
            <View style={{ flex: 1 }}><Text style={styles.cardTitle}>Delivery addresses</Text><Text style={styles.sectionNote}>Save home, work or another delivery location.</Text></View>
            <Pressable onPress={openNewAddress} style={styles.addSmall}><Ionicons name="add" size={17} color={theme.colors.white} /><Text style={styles.addSmallText}>Add</Text></Pressable>
          </View>
          {addresses.length === 0 && <Text style={styles.emptyText}>No saved addresses yet. Add your first delivery address.</Text>}
          {addresses.map((address) => (
            <View key={address.id} style={styles.addressCard}>
              <View style={styles.addressTitleRow}>
                <Text style={styles.addressLabel}>{address.label}</Text>
                {address.isDefault && <Text style={styles.defaultPill}>DEFAULT</Text>}
              </View>
              <Text style={styles.addressText}>{address.address}</Text>
              <View style={styles.addressActions}>
                {!address.isDefault && <Pressable onPress={() => setDefaultAddress(address.id)} disabled={busy}><Text style={styles.linkText}>Make default</Text></Pressable>}
                <Pressable onPress={() => openEditAddress(address)}><Text style={styles.linkText}>Edit</Text></Pressable>
                <Pressable onPress={() => removeAddress(address.id)} disabled={busy}><Text style={styles.removeText}>Remove</Text></Pressable>
              </View>
            </View>
          ))}
          {addressFormOpen && (
            <View style={styles.addressForm}>
              <Text style={styles.formTitle}>{editingAddressId ? "Edit address" : "Add a new address"}</Text>
              <Text style={styles.label}>Address label</Text>
              <View style={styles.labelChoices}>
                {["Home", "Work", "Other"].map((item) => (
                  <Pressable key={item} onPress={() => setAddressLabel(item)} style={[styles.labelChoice, addressLabel === item && styles.labelChoiceActive]}>
                    <Text style={[styles.labelChoiceText, addressLabel === item && styles.labelChoiceTextActive]}>{item}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.label}>Full delivery address</Text>
              <TextInput
                style={[styles.field, styles.addressInput]}
                value={addressText}
                onChangeText={setAddressText}
                placeholder="House / flat, street, area, city, PIN code"
                placeholderTextColor={theme.colors.muted}
                multiline
                textAlignVertical="top"
              />
              <Pressable onPress={useCurrentLocation} disabled={locating} style={styles.locationButton}>
                {locating ? <ActivityIndicator color={theme.colors.green} /> : <Ionicons name="navigate-outline" size={17} color={theme.colors.green} />}
                <Text style={styles.locationText}>{locating ? "Finding your location…" : "Use my current location"}</Text>
              </Pressable>
              <Pressable onPress={() => setMakeDefault((value) => !value)} style={styles.defaultToggle}>
                <Ionicons name={makeDefault ? "checkbox" : "square-outline"} size={20} color={theme.colors.green} />
                <Text style={styles.defaultToggleText}>Set as default delivery address</Text>
              </Pressable>
              <View style={styles.formActions}>
                <Pressable onPress={() => setAddressFormOpen(false)} style={styles.cancelButton}><Text style={styles.cancelText}>Cancel</Text></Pressable>
                <Pressable onPress={saveAddress} disabled={busy} style={[styles.primary, styles.saveAddressButton, busy && styles.disabled]}><Text style={styles.primaryText}>{busy ? "Saving…" : "Save address"}</Text></Pressable>
              </View>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Account security</Text>
          <Text style={styles.email}>{user.email}</Text>
          <Pressable onPress={sendPasswordReset} style={styles.linkButton}><Text style={styles.linkText}>Send password reset link</Text></Pressable>
          <Pressable onPress={signOut} style={styles.signOut}><Text style={styles.signOutText}>Sign out</Text></Pressable>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>{authMode === "signup" ? "JOIN SAFFRON & STONE" : "WELCOME TO SAFFRON & STONE"}</Text>
      <Text style={styles.title}>{authMode === "signup" ? "Create your account" : "Welcome back"}</Text>
      <Text style={styles.subtitle}>{authMode === "signup" ? "Save your delivery details and make ordering easier." : "Sign in for saved addresses and order history."}</Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{authMode === "signup" ? "Your details" : "Sign in details"}</Text>
        {authMode === "signup" && (
          <>
            <Text style={styles.label}>Full name</Text>
            <TextInput style={styles.field} value={name} onChangeText={setName} placeholder="Full name" placeholderTextColor={theme.colors.muted} autoCapitalize="words" />
            <Text style={styles.label}>Phone number (optional)</Text>
            <TextInput style={styles.field} value={phone} onChangeText={setPhone} placeholder="Mobile number" placeholderTextColor={theme.colors.muted} keyboardType="phone-pad" />
          </>
        )}
        <Text style={styles.label}>Email address</Text>
        <TextInput style={styles.field} value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor={theme.colors.muted} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Text style={styles.label}>Password</Text>
        <TextInput style={styles.field} value={password} onChangeText={setPassword} placeholder="At least 8 characters" placeholderTextColor={theme.colors.muted} secureTextEntry autoCapitalize="none" autoComplete={authMode === "signup" ? "new-password" : "current-password"} />
        {!!authError && <Text style={styles.errorText}>{authError}</Text>}
        {!!authNotice && <Text style={styles.noticeText}>{authNotice}</Text>}
        <Pressable onPress={authMode === "signup" ? signUp : signIn} disabled={busy} style={[styles.primary, busy && styles.disabled]}>
          <Text style={styles.primaryText}>{busy ? "Please wait…" : authMode === "signup" ? "Create account" : "Sign in"}</Text>
        </Pressable>
        {authMode === "signin" && <Pressable onPress={async () => {
          if (!email.trim()) return setAuthError("Enter your email address first.");
          const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
          setAuthNotice(error ? "" : "Password reset instructions have been sent to your email.");
          setAuthError(error?.message || "");
        }} style={styles.linkButton}><Text style={styles.linkText}>Forgot password?</Text></Pressable>}
        <Pressable onPress={() => { setAuthMode(authMode === "signup" ? "signin" : "signup"); setAuthError(""); setAuthNotice(""); }} style={styles.modeSwitch}>
          <Text style={styles.modeSwitchText}>{authMode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.paper },
  content: { padding: 22, paddingBottom: 42 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.paper },
  eyebrow: { color: theme.colors.orange, fontWeight: "800", fontSize: 9, letterSpacing: 1.7 },
  title: { color: theme.colors.ink, fontFamily: "serif", fontSize: 34, fontWeight: "700", marginTop: 6 },
  subtitle: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 18 },
  profile: { flexDirection: "row", alignItems: "center", gap: 13, backgroundColor: theme.colors.greenSoft, borderRadius: theme.radius.lg, padding: 16, marginBottom: 13 },
  avatar: { width: 46, height: 46, borderRadius: 30, backgroundColor: theme.colors.green, alignItems: "center", justifyContent: "center" },
  avatarText: { color: theme.colors.white, fontFamily: "serif", fontSize: 22 },
  profileName: { color: theme.colors.ink, fontWeight: "800", fontSize: 13 },
  email: { color: theme.colors.muted, fontSize: 11, lineHeight: 17, marginTop: 4 },
  card: { backgroundColor: theme.colors.white, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.line, padding: 17, marginBottom: 13 },
  cardTitle: { color: theme.colors.ink, fontFamily: "serif", fontSize: 20, fontWeight: "700", marginBottom: 8 },
  label: { color: theme.colors.muted, fontSize: 10, fontWeight: "800", marginBottom: 6, marginTop: 5 },
  field: { minHeight: 46, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.paper, borderRadius: 10, paddingHorizontal: 13, color: theme.colors.ink, marginBottom: 11, fontSize: 12 },
  primary: { backgroundColor: theme.colors.green, borderRadius: 999, alignItems: "center", justifyContent: "center", padding: 13, marginTop: 7 },
  primaryText: { color: theme.colors.white, fontWeight: "800", fontSize: 11 },
  disabled: { opacity: 0.55 },
  linkButton: { alignSelf: "flex-start", paddingVertical: 11 },
  linkText: { color: theme.colors.green, fontWeight: "800", fontSize: 11 },
  signOut: { borderTopWidth: 1, borderTopColor: theme.colors.line, marginTop: 10, paddingTop: 14, alignSelf: "flex-start" },
  signOutText: { color: theme.colors.danger, fontWeight: "800", fontSize: 12 },
  addressHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  sectionNote: { color: theme.colors.muted, fontSize: 10, lineHeight: 15, marginTop: 1 },
  addSmall: { backgroundColor: theme.colors.green, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, flexDirection: "row", alignItems: "center", gap: 3 },
  addSmallText: { color: theme.colors.white, fontSize: 10, fontWeight: "800" },
  emptyText: { color: theme.colors.muted, fontSize: 11, lineHeight: 17, marginTop: 10 },
  addressCard: { borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.paper, borderRadius: 13, padding: 12, marginTop: 10 },
  addressTitleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  addressLabel: { color: theme.colors.ink, fontWeight: "800", fontSize: 12 },
  defaultPill: { color: theme.colors.green, backgroundColor: theme.colors.greenSoft, borderRadius: 999, overflow: "hidden", paddingHorizontal: 8, paddingVertical: 4, fontSize: 8, fontWeight: "900" },
  addressText: { color: theme.colors.muted, fontSize: 11, lineHeight: 17, marginTop: 6 },
  addressActions: { flexDirection: "row", gap: 18, marginTop: 10 },
  removeText: { color: theme.colors.danger, fontWeight: "800", fontSize: 10 },
  addressForm: { backgroundColor: theme.colors.paper, borderRadius: 14, padding: 13, marginTop: 14, borderWidth: 1, borderColor: theme.colors.line },
  formTitle: { color: theme.colors.ink, fontFamily: "serif", fontSize: 18, fontWeight: "700", marginBottom: 7 },
  labelChoices: { flexDirection: "row", gap: 7, marginBottom: 10 },
  labelChoice: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.white },
  labelChoiceActive: { backgroundColor: theme.colors.greenSoft, borderColor: theme.colors.green },
  labelChoiceText: { color: theme.colors.muted, fontSize: 10, fontWeight: "700" },
  labelChoiceTextActive: { color: theme.colors.green },
  addressInput: { minHeight: 88, paddingTop: 11 },
  locationButton: { flexDirection: "row", gap: 8, alignItems: "center", paddingVertical: 10 },
  locationText: { color: theme.colors.green, fontSize: 11, fontWeight: "800" },
  defaultToggle: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9 },
  defaultToggleText: { color: theme.colors.ink, fontSize: 11 },
  formActions: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 9, marginTop: 7 },
  cancelButton: { paddingHorizontal: 14, paddingVertical: 12 },
  cancelText: { color: theme.colors.muted, fontWeight: "800", fontSize: 11 },
  saveAddressButton: { minWidth: 124 },
  noticeText: { color: theme.colors.greenDark, backgroundColor: theme.colors.greenSoft, padding: 11, borderRadius: 11, fontSize: 11, lineHeight: 16, marginBottom: 8 },
  errorText: { color: theme.colors.danger, backgroundColor: "#FBEAE7", padding: 11, borderRadius: 11, fontSize: 11, lineHeight: 16, marginBottom: 8 },
  modeSwitch: { paddingVertical: 13, alignItems: "center" },
  modeSwitchText: { color: theme.colors.green, fontSize: 11, fontWeight: "800" }
});
