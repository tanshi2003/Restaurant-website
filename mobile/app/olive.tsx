import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/constants/theme";
import { menuItems } from "@/data/menu";
import { ENDPOINTS } from "@/lib/endpoints";
import { useCartStore } from "@/store/cart";

type Message = { role: "user" | "assistant"; text: string };
type Action = {
  type: string;
  items?: Array<{ id: number; quantity: number }>;
  dishIds?: number[];
};

export default function OliveScreen() {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", text: "Hey, I'm Olive 🌿 I can help you explore the menu, recommend dishes and manage your bag. What are you in the mood for?" }
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const addItem = useCartStore((state) => state.addItem);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const cart = useCartStore((state) => state.items);

  const catalog = useMemo(() => menuItems.map((dish) => ({
    id: dish.id,
    name: dish.name,
    cat: dish.category,
    cuisine: dish.cuisine,
    section: dish.section,
    price: dish.price,
    diet: dish.diet,
    desc: dish.description,
    available: true,
    imageStatus: "ready"
  })), []);

  async function sendMessage(text = input) {
    const message = text.trim();
    if (!message || busy) return;
    const nextMessages = [...messages, { role: "user" as const, text: message }];
    setMessages(nextMessages);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch(ENDPOINTS.oliveChat, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          history: nextMessages.slice(-10).map((item) => ({
            role: item.role === "assistant" ? "model" : "user",
            text: item.text
          })),
          catalog,
          currentCart: Object.entries(cart).map(([id, quantity]) => ({ id: Number(id), quantity }))
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Olive could not answer just now.");
      const reply = String(data.reply || "I couldn't put together an answer just yet.");
      for (const action of (data.actions || []) as Action[]) {
        if (action.type === "add_to_cart") (action.items || []).forEach((item) => addItem(item.id, item.quantity));
        if (action.type === "set_cart_quantity") (action.items || []).forEach((item) => setQuantity(item.id, item.quantity));
        if (action.type === "remove_from_cart") (action.dishIds || []).forEach(removeItem);
        if (action.type === "show_cart" || action.type === "open_checkout") router.push("/(tabs)/bag");
      }
      setMessages((current) => [...current, { role: "assistant", text: reply }]);
    } catch (error) {
      setMessages((current) => [...current, { role: "assistant", text: error instanceof Error ? error.message : "Olive is unavailable right now." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}>
      <Stack.Screen options={{ title: "Meet Olive", headerShown: true, headerStyle: { backgroundColor: theme.colors.green }, headerTintColor: "#FFFFFF", headerTitleStyle: { fontFamily: "serif" } }} />
      <View style={styles.intro}><Ionicons name="sparkles" size={18} color={theme.colors.orange} /><Text style={styles.introText}>Your Saffron & Stone food guide</Text></View>
      <FlatList
        style={styles.messages}
        contentContainerStyle={styles.messageList}
        keyboardShouldPersistTaps="handled"
        data={messages}
        keyExtractor={(_, index) => String(index)}
        renderItem={({ item }) => <View style={[styles.bubble, item.role === "user" ? styles.userBubble : styles.assistantBubble]}><Text style={[styles.messageText, item.role === "user" && styles.userText]}>{item.text}</Text></View>}
      />
      {busy ? <View style={styles.typing}><ActivityIndicator color={theme.colors.green} /><Text style={styles.typingText}>Olive is thinking…</Text></View> : null}
      <View style={styles.quick}>
        <Pressable onPress={() => sendMessage("Show vegetarian dishes under ₹300")}><Text style={styles.quickText}>Veg under ₹300</Text></Pressable>
        <Pressable onPress={() => sendMessage("Suggest something spicy and filling")}><Text style={styles.quickText}>Spicy & filling</Text></Pressable>
        <Pressable onPress={() => router.push("/(tabs)/bag")}><Text style={styles.quickText}>My bag</Text></Pressable>
      </View>
      <View style={styles.composer}>
        <TextInput value={input} onChangeText={setInput} placeholder="Tell me what you fancy…" placeholderTextColor={theme.colors.muted} style={styles.input} multiline={false} returnKeyType="send" blurOnSubmit onSubmitEditing={() => sendMessage()} textAlignVertical="center" />
        <Pressable disabled={busy || !input.trim()} onPress={() => sendMessage()} style={[styles.send, (busy || !input.trim()) && styles.sendDisabled]}><Ionicons name="arrow-up" size={20} color="#FFFFFF" /></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.paper },
  intro: { flexDirection: "row", gap: 8, alignItems: "center", paddingHorizontal: 18, paddingVertical: 12 },
  introText: { color: theme.colors.muted, fontSize: 11, fontWeight: "700" },
  messages: { flex: 1 },
  messageList: { padding: 15, gap: 9 },
  bubble: { maxWidth: "88%", borderRadius: 15, paddingHorizontal: 14, paddingVertical: 11 },
  assistantBubble: { alignSelf: "flex-start", backgroundColor: theme.colors.paperDeep },
  userBubble: { alignSelf: "flex-end", backgroundColor: theme.colors.green },
  messageText: { color: theme.colors.ink, fontSize: 12, lineHeight: 18 },
  userText: { color: "#FFFFFF" },
  typing: { flexDirection: "row", gap: 8, alignItems: "center", paddingHorizontal: 18, paddingVertical: 8 },
  typingText: { color: theme.colors.muted, fontSize: 10 },
  quick: { flexDirection: "row", flexWrap: "wrap", gap: 7, paddingHorizontal: 13, paddingBottom: 10 },
  quickText: { color: theme.colors.green, borderColor: theme.colors.line, borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 8, fontSize: 10, fontWeight: "800", overflow: "hidden" },
  composer: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.colors.line, backgroundColor: theme.colors.white },
  input: { flex: 1, height: 48, minWidth: 0, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 0, borderWidth: 1, borderColor: theme.colors.line, color: theme.colors.ink, fontSize: 13, includeFontPadding: false, textAlignVertical: "center" },
  send: { width: 42, height: 42, borderRadius: 22, backgroundColor: theme.colors.green, alignItems: "center", justifyContent: "center" },
  sendDisabled: { opacity: 0.45 }
});
