import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { theme } from "@/constants/theme";
import { useAuth } from "@/providers/AuthProvider";
import { supabase } from "@/lib/supabase";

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

  useEffect(() => {
    setName(user?.user_metadata?.full_name || "");
    setPhone(user?.user_metadata?.phone || "");
    if (user?.email) setEmail(user.email);
  }, [user?.id, user?.user_metadata?.updated_at]);

  const displayName = useMemo(
    () => user?.user_metadata?.full_name || user?.email || "Saffron & Stone customer",
    [user]
  );

  async function signIn() {
    setAuthNotice("");
    setAuthError("");
    if (!email.trim() || !password) {
      setAuthError("Enter your email address and password.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });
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
      data: {
        ...(user?.user_metadata || {}),
        full_name: name.trim(),
        phone: phone.trim()
      }
    });
    setBusy(false);
    Alert.alert(error ? "Could not save" : "Profile updated", error?.message || "Your details have been saved.");
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert("Sign out failed", error.message);
    else router.replace("/(tabs)");
  }

  async function sendPasswordReset() {
    if (!user?.email) return;
    const { error } = await supabase.auth.resetPasswordForEmail(user.email);
    Alert.alert(
      error ? "Could not send link" : "Check your inbox",
      error?.message || "Password reset instructions have been sent."
    );
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={theme.colors.green} /></View>;
  }

  if (user) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>A PLACE AT OUR TABLE</Text>
        <Text style={styles.title}>Your account</Text>
        <Text style={styles.subtitle}>Manage your profile and account security.</Text>

        <View style={styles.profile}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName}>{displayName}</Text>
            <Text style={styles.email}>{user.email}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Profile details</Text>
          <Text style={styles.label}>Full name</Text>
          <TextInput style={styles.field} value={name} onChangeText={setName} placeholder="Your full name" placeholderTextColor={theme.colors.muted} autoCapitalize="words" />
          <Text style={styles.label}>Phone number</Text>
          <TextInput style={styles.field} value={phone} onChangeText={setPhone} placeholder="Mobile number" placeholderTextColor={theme.colors.muted} keyboardType="phone-pad" />
          <Pressable onPress={saveProfile} disabled={busy} style={[styles.primary, busy && styles.disabled]}>
            <Text style={styles.primaryText}>{busy ? "Saving…" : "Save profile"}</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Account security</Text>
          <Text style={styles.email}>{user.email}</Text>
          <Pressable onPress={sendPasswordReset} style={styles.linkButton}>
            <Text style={styles.linkText}>Send password reset link</Text>
          </Pressable>
          <Pressable onPress={signOut} style={styles.signOut}>
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>{authMode === "signup" ? "JOIN SAFFRON & STONE" : "WELCOME TO SAFFRON & STONE"}</Text>
      <Text style={styles.title}>{authMode === "signup" ? "Create your account" : "Welcome back"}</Text>
      <Text style={styles.subtitle}>{authMode === "signup" ? "Save your details and keep your dine-in orders together." : "Sign in to see your profile and order history."}</Text>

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
        {authMode === "signin" && (
          <Pressable onPress={async () => {
            if (!email.trim()) {
              setAuthError("Enter your email address first.");
              return;
            }
            const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
            setAuthNotice(error ? "" : "Password reset instructions have been sent to your email.");
            setAuthError(error?.message || "");
          }} style={styles.linkButton}>
            <Text style={styles.linkText}>Forgot password?</Text>
          </Pressable>
        )}
        <Pressable onPress={() => {
          setAuthMode(authMode === "signup" ? "signin" : "signup");
          setAuthError("");
          setAuthNotice("");
        }} style={styles.modeSwitch}>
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
  noticeText: { color: theme.colors.greenDark, backgroundColor: theme.colors.greenSoft, padding: 11, borderRadius: 11, fontSize: 11, lineHeight: 16, marginBottom: 8 },
  errorText: { color: theme.colors.danger, backgroundColor: "#FBEAE7", padding: 11, borderRadius: 11, fontSize: 11, lineHeight: 16, marginBottom: 8 },
  modeSwitch: { paddingVertical: 13, alignItems: "center" },
  modeSwitchText: { color: theme.colors.green, fontSize: 11, fontWeight: "800" }
});
