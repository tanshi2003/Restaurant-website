import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { Stack, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/constants/theme";
import { menuItems } from "@/data/menu";
import { ENDPOINTS } from "@/lib/endpoints";
import { useCartStore } from "@/store/cart";
import { DishCard } from "@/components/DishCard";
import type { MenuDish } from "@/types/menu";

type Message = {
  role: "user" | "assistant";
  text: string;
  contextText?: string;
  dishIds?: number[];
  retryText?: string;
};

type Action = {
  type: string;
  items?: Array<{ id: number; quantity: number }>;
  dishIds?: number[];
};

type Suggestion = {
  id?: number;
  dish_id?: number;
  name?: string;
  price?: number;
  diet?: "veg" | "nonveg" | "unknown";
  image?: string;
};

const initialMessage: Message = {
  role: "assistant",
  text: "Hey, I'm Olive 🌿 I can help you explore the menu, recommend dishes and manage your bag. What are you in the mood for?"
};

export default function OliveScreen() {
  const [messages, setMessages] = useState<Message[]>([initialMessage]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);
  const sendingRef = useRef(false);
  const shownDishIds = useRef(new Map<string, Set<number>>());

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
    subcategory: dish.subcategory || "",
    keywords: dish.keywords || [dish.name, dish.category, dish.section, dish.cuisine].join(" "),
    aliases: dish.aliases || "",
    price: dish.price,
    diet: dish.diet,
    desc: dish.description,
    image: dish.image,
    available: true,
    imageStatus: "ready"
  })), []);

  useEffect(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages, busy]);

  async function sendMessage(text = input) {
    const message = text.trim();
    if (!message || sendingRef.current) return;

    if (/^(show )?(my )?(bag|cart)$/i.test(message)) {
      setMessages((current) => [...current,
        { role: "user", text: message },
        { role: "assistant", text: "Opening your current bag. You can adjust quantities or continue to dine-in checkout there." }
      ]);
      setInput("");
      router.push("/(tabs)/bag");
      return;
    }

    sendingRef.current = true;
    const nextMessages = [...messages, { role: "user" as const, text: message }];
    setMessages(nextMessages);
    setInput("");
    setBusy(true);

    try {
      const response = await fetch(ENDPOINTS.oliveChat, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          history: nextMessages.slice(-12).map((item) => ({
            role: item.role === "assistant" ? "model" : "user",
            text: item.contextText || item.text
          })),
          catalog,
          currentCart: Object.entries(cart).map(([id, quantity]) => ({
            id: Number(id),
            quantity
          }))
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(data.error || "Olive could not answer just now.");
        Object.assign(error, { payload: data, status: response.status });
        throw error;
      }

      const actions = (Array.isArray(data.actions) ? data.actions : []) as Action[];
      for (const action of actions) {
        if (action.type === "add_to_cart") {
          (action.items || []).forEach((item) => addItem(item.id, item.quantity));
        } else if (action.type === "set_cart_quantity") {
          (action.items || []).forEach((item) => setQuantity(item.id, item.quantity));
        } else if (action.type === "remove_from_cart") {
          (action.dishIds || []).forEach(removeItem);
        } else if (action.type === "show_cart" || action.type === "open_checkout") {
          router.push("/(tabs)/bag");
        }
      }

      const reply = String(data.reply || "I couldn't put together an answer just yet.");
      // The chat API may return suggestion IDs as either id or dish_id.
      // Normalize both shapes so menu recommendations always become tappable cards.
      const rawSuggestions = Array.isArray(data.suggestions)
        ? data.suggestions
        : Array.isArray(data.items)
          ? data.items
          : [];
      const suggestions = !actions.some((action) => action.type === "add_to_cart")
        ? (rawSuggestions as Suggestion[])
        : [];
      const previousUserText = nextMessages.filter((turn) => turn.role === "user").slice(-2)[0]?.text || "";
      const isShowMore = /^(show more|show me more|more options|more dishes|see more|another few|more please|more of these)$/i.test(message);
      const suggestionKey = (isShowMore && previousUserText ? previousUserText : message).toLowerCase().replace(/\s+/g, " ").trim();
      const shownForQuery = shownDishIds.current.get(suggestionKey) || new Set<number>();
      const dishIds = [...new Set(suggestions
        .map((item) => Number(item.id ?? item.dish_id))
        .filter((id) => Number.isSafeInteger(id) && menuItems.some((dish) => dish.id === id) && !shownForQuery.has(id)))]
        .slice(0, 8);

      dishIds.forEach((id) => shownForQuery.add(id));
      shownDishIds.current.set(suggestionKey, shownForQuery);
      const dishNames = dishIds.map((id) => menuItems.find((dish) => dish.id === id)?.name).filter(Boolean);
      const contextText = [reply, ...(dishNames.length ? ["Menu cards shown: " + dishNames.join("; ")] : [])].join("\n");

      setMessages((current) => [...current, {
        role: "assistant",
        text: dishIds.length || !suggestions.length
          ? reply
          : "I've already shown those menu options above. Tell me another preference or ask me to show more.",
        contextText,
        dishIds
      }]);
    } catch (error) {
      const payload = (error as Error & { payload?: { code?: string; upstreamStatus?: number; upstreamCode?: string } }).payload;
      let errorText = error instanceof Error ? error.message : "Olive is unavailable right now.";
      if (payload?.code === "GEMINI_UPSTREAM" || payload?.code === "GEMINI_REQUEST_INVALID" || payload?.code === "GEMINI_REQUEST_FAILED") {
        errorText = "Olive's AI request failed (" + (payload.upstreamStatus || "unknown") + ", " + (payload.upstreamCode || payload.code) + "). Please retry.";
      }
      setMessages((current) => [...current, { role: "assistant", text: errorText, retryText: message }]);
    } finally {
      setBusy(false);
      sendingRef.current = false;
    }
  }

  function renderMessage({ item }: { item: Message }) {
    return (
      <View style={styles.messageGroup}>
        <View style={[styles.bubble, item.role === "user" ? styles.userBubble : styles.assistantBubble]}>
          <Text style={[styles.messageText, item.role === "user" && styles.userText]}>{item.text}</Text>
        </View>
        {item.dishIds?.map((id) => {
          const dish = menuItems.find((entry) => entry.id === id) as MenuDish | undefined;
          if (!dish) return null;
          return (
            <View key={id} style={styles.dishCardWrap}>
              <DishCard
                dish={dish}
                compact
                quantity={cart[id] || 0}
                onAdd={() => addItem(id)}
                onQuantityChange={(quantity) => setQuantity(id, quantity)}
                onPress={() => router.push({ pathname: "/dish/[id]", params: { id: String(id) } })}
              />
            </View>
          );
        })}
        {item.retryText ? (
          <Pressable style={styles.retryButton} onPress={() => sendMessage(item.retryText || "")}>
            <Ionicons name="refresh" size={14} color={theme.colors.green} />
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
    >
      <Stack.Screen options={{
        title: "Meet Olive",
        headerShown: true,
        headerStyle: { backgroundColor: theme.colors.green },
        headerTintColor: "#FFFFFF",
        headerTitleStyle: { fontFamily: "serif" }
      }} />
      <View style={styles.intro}>
        <Ionicons name="sparkles" size={18} color={theme.colors.orange} />
        <Text style={styles.introText}>Your Saffron & Stone food guide</Text>
      </View>
      <FlatList
        ref={listRef}
        style={styles.messages}
        contentContainerStyle={styles.messageList}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={messages}
        keyExtractor={(_, index) => String(index)}
        renderItem={renderMessage}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        showsVerticalScrollIndicator={false}
      />
      {busy ? (
        <View style={styles.typing}>
          <ActivityIndicator color={theme.colors.green} />
          <Text style={styles.typingText}>Olive is thinking…</Text>
        </View>
      ) : null}
      <View style={styles.quick}>
        <Pressable onPress={() => sendMessage("Show vegetarian dishes under ₹300")} style={styles.quickChip}>
          <Text style={styles.quickText}>Veg under ₹300</Text>
        </Pressable>
        <Pressable onPress={() => sendMessage("Suggest something spicy and filling")} style={styles.quickChip}>
          <Text style={styles.quickText}>Spicy & filling</Text>
        </Pressable>
        <Pressable onPress={() => router.push("/(tabs)/bag")} style={styles.quickChip}>
          <Text style={styles.quickText}>My bag · {Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)}</Text>
        </Pressable>
      </View>
      <View style={styles.composer}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Type a message..."
          placeholderTextColor={theme.colors.muted}
          selectionColor={theme.colors.green}
          style={styles.input}
          multiline={false}
          returnKeyType="send"
          blurOnSubmit
          onSubmitEditing={() => sendMessage()}
          editable={!busy}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send message to Olive"
          disabled={busy || !input.trim()}
          onPress={() => sendMessage()}
          style={[styles.send, (busy || !input.trim()) && styles.sendDisabled]}
        >
          <Ionicons name="arrow-up" size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: 0, backgroundColor: theme.colors.paper },
  intro: { flexDirection: "row", gap: 8, alignItems: "center", paddingHorizontal: 18, paddingVertical: 12 },
  introText: { color: theme.colors.muted, fontSize: 11, fontWeight: "700" },
  messages: { flex: 1, minHeight: 0 },
  messageList: { paddingHorizontal: 15, paddingTop: 8, paddingBottom: 18, gap: 11 },
  messageGroup: { width: "100%", gap: 8 },
  bubble: { maxWidth: "88%", borderRadius: 15, paddingHorizontal: 14, paddingVertical: 11 },
  assistantBubble: { alignSelf: "flex-start", backgroundColor: theme.colors.paperDeep },
  userBubble: { alignSelf: "flex-end", backgroundColor: theme.colors.green },
  messageText: { color: theme.colors.ink, fontSize: 12, lineHeight: 18 },
  userText: { color: "#FFFFFF" },
  dishCardWrap: { width: "88%", alignSelf: "flex-start" },
  typing: { flexDirection: "row", gap: 8, alignItems: "center", paddingHorizontal: 18, paddingVertical: 8 },
  typingText: { color: theme.colors.muted, fontSize: 10 },
  quick: { flexDirection: "row", flexWrap: "wrap", gap: 7, paddingHorizontal: 13, paddingBottom: 10 },
  quickChip: { borderWidth: 1, borderColor: theme.colors.line, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 8, backgroundColor: theme.colors.white },
  quickText: { color: theme.colors.green, fontSize: 10, fontWeight: "800" },
  retryButton: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.greenSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  retryText: { color: theme.colors.green, fontSize: 11, fontWeight: "800" },
  composer: { flexDirection: "row", flexShrink: 0, alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, borderTopWidth: 1, borderTopColor: theme.colors.line, backgroundColor: theme.colors.white, elevation: 5 },
  input: { flex: 1, height: 56, minHeight: 56, minWidth: 0, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 0, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.white, color: theme.colors.ink, fontSize: 16, lineHeight: 22, includeFontPadding: false, textAlign: "left", textAlignVertical: "center" },
  send: { width: 44, height: 44, flexShrink: 0, borderRadius: 22, backgroundColor: theme.colors.green, alignItems: "center", justifyContent: "center" },
  sendDisabled: { opacity: 0.45 }
});
