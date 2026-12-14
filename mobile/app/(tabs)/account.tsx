import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, View, Pressable } from "react-native";
import { theme } from "@/constants/theme";
import { useAuth } from "@/providers/AuthProvider";
import { supabase } from "@/lib/supabase";

export default function AccountScreen() {
  const { user, loading } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(user?.user_metadata?.full_name || "");
  }, [user?.id]);

  async function signIn() {
    if (!email.trim() || !password) return Alert.alert("Missing details", "Enter your email and password.");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) Alert.alert("Sign in failed", error.message);
  }

  async function signUp() {
    if (name.trim().length < 2 || !email.trim() || password.length < 8) {
      return Alert.alert("Check your details", "Enter your name, email and a password with at least 8 characters.");
    }
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() } }
    });
    setBusy(false);
    if (error) Alert.alert("Sign up failed", error.message);
    else Alert.alert("Check your email", "If email confirmation is enabled, follow the link to confirm your account before signing in.");
  }

  async function saveName() {
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
    setBusy(false);
    Alert.alert(error ? "Could not save" : "Profile updated", error?.message || "Your name has been saved.");
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert("Sign out failed", error.message);
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color={theme.colors.green} /></View>;

  if (user) {
    const meta = user.user_metadata || {};
    const addresses = Array.isArray(meta.addresses) ? meta.addresses : [];
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>A PLACE AT OUR TABLE</Text>
        <Text style={styles.title}>Your account.</Text>
        <Text style={styles.subtitle}>Manage your profile and preferences.</Text>
        <View style={styles.profile}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{(meta.full_name || user.email || "S").charAt(0).toUpperCase()}</Text></View>
          <View style={{ flex: 1 }}><Text style={styles.name}>{meta.full_name || "Saffron & Stone customer"}</Text><Text style={styles.email}>{user.email}</Text></View>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Profile details</Text>
          <Text style={styles.label}>Full name</Text>
          <TextInput style={styles.field} value={name} onChangeText={setName} placeholder="Your full name" placeholderTextColor={theme.colors.muted} />
          <Pressable onPress={saveName} disabled={busy} style={styles.primary}><Text style={styles.primaryText}>{busy ? "Saving…" : "Save profile"}</Text></Pressable>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Saved addresses</Text>
          {addresses.length ? addresses.map((item: {id?:string;label?:string;address?:string}, index: number) => <Text key={item.id || index} style={styles.address}>{item.label || "Saved address"} · {item.address}</Text>) : <Text style={styles.email}>No saved addresses yet. You can add them on the website for now.</Text>}
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Account security</Text>
          <Text style={styles.email}>{user.email}</Text>
          <Pressable onPress={async () => {
            const { error } = await supabase.auth.resetPasswordForEmail(user.email || "");
            Alert.alert(error ? "Could not send link" : "Check your inbox", error?.message || "Password reset link sent.");
          }} style={styles.linkButton}><Text style={styles.linkText}>Send password reset link</Text></Pressable>
          <Pressable onPress={signOut} style={styles.signOut}><Text style={styles.signOutText}>Sign out</Text></Pressable>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>WELCOME TO SAFFRON & STONE</Text>
      <Text style={styles.title}>Come on in.</Text>
      <Text style={styles.subtitle}>Sign in to access your account and order history.</Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Your details</Text>
        <TextInput style={styles.field} value={name} onChangeText={setName} placeholder="Full name (for new accounts)" placeholderTextColor={theme.colors.muted} />
        <TextInput style={styles.field} value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor={theme.colors.muted} autoCapitalize="none" keyboardType="email-address" />
        <TextInput style={styles.field} value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor={theme.colors.muted} secureTextEntry />
        <Pressable onPress={signIn} disabled={busy} style={styles.primary}><Text style={styles.primaryText}>{busy ? "Please wait…" : "Sign in"}</Text></Pressable>
        <Pressable onPress={signUp} disabled={busy} style={styles.secondary}><Text style={styles.secondaryText}>Create an account</Text></Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.paper },
  content: { padding: 22, paddingBottom: 35 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.paper },
  eyebrow: { color: theme.colors.orange, fontWeight: "800", fontSize: 9, letterSpacing: 1.7 },
  title: { color: theme.colors.ink, fontFamily: "serif", fontSize: 36, fontWeight: "700", marginTop: 5 },
  subtitle: { color: theme.colors.muted, fontSize: 12, marginTop: 5, marginBottom: 18 },
  profile: { flexDirection: "row", alignItems: "center", gap: 13, backgroundColor: theme.colors.greenSoft, borderRadius: theme.radius.lg, padding: 16, marginBottom: 13 },
  avatar: { width: 46, height: 46, borderRadius: 30, backgroundColor: theme.colors.green, alignItems: "center", justifyContent: "center" },
  avatarText: { color: theme.colors.white, fontFamily: "serif", fontSize: 22 },
  name: { color: theme.colors.ink, fontWeight: "800", fontSize: 13 },
  email: { color: theme.colors.muted, fontSize: 11, lineHeight: 17, marginTop: 4 },
  card: { backgroundColor: theme.colors.white, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.line, padding: 17, marginBottom: 13 },
  cardTitle: { color: theme.colors.ink, fontFamily: "serif", fontSize: 20, fontWeight: "700", marginBottom: 10 },
  label: { color: theme.colors.muted, fontSize: 10, fontWeight: "800", marginBottom: 6 },
  field: { height: 46, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.paper, borderRadius: 10, paddingHorizontal: 13, color: theme.colors.ink, marginBottom: 11, fontSize: 12 },
  primary: { backgroundColor: theme.colors.green, borderRadius: 999, alignItems: "center", padding: 13, marginTop: 4 },
  primaryText: { color: theme.colors.white, fontWeight: "800", fontSize: 11 },
  secondary: { borderColor: theme.colors.line, borderWidth: 1, borderRadius: 999, alignItems: "center", padding: 13, marginTop: 9 },
  secondaryText: { color: theme.colors.green, fontWeight: "800", fontSize: 11 },
  address: { color: theme.colors.ink, fontSize: 11, lineHeight: 18, paddingVertical: 6 },
  linkButton: { alignSelf: "flex-start", paddingVertical: 10 },
  linkText: { color: theme.colors.green, fontWeight: "700", fontSize: 11 },
  signOut: { borderTopWidth: 1, borderTopColor: theme.colors.line, marginTop: 10, paddingTop: 14, alignSelf: "flex-start" },
  signOutText: { color: theme.colors.danger, fontWeight: "800", fontSize: 12 }
});
