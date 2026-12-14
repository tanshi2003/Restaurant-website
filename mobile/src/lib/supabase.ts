import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

// Supabase sessions can exceed SecureStore's historical single-value limits.
// Store large values in secure chunks, writing the chunk count last.
const CHUNK_SIZE = 1700;

const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const chunkCount = await SecureStore.getItemAsync(key + ".chunks");
    if (!chunkCount) return SecureStore.getItemAsync(key);
    const count = Number(chunkCount);
    if (!Number.isInteger(count) || count < 1 || count > 20) return null;
    const chunks = await Promise.all(
      Array.from({ length: count }, (_, index) =>
        SecureStore.getItemAsync(key + ".chunk." + index)
      )
    );
    if (chunks.some((part) => part === null)) return null;
    return chunks.join("");
  },
  async setItem(key: string, value: string): Promise<void> {
    const oldCount = Number(await SecureStore.getItemAsync(key + ".chunks") || 0);
    await SecureStore.deleteItemAsync(key + ".chunks").catch(() => undefined);
    await SecureStore.deleteItemAsync(key).catch(() => undefined);

    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
    } else {
      const parts = Array.from(
        { length: Math.ceil(value.length / CHUNK_SIZE) },
        (_, index) => value.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE)
      );
      if (parts.length > 20) throw new Error("Auth session is too large for secure storage.");
      await Promise.all(
        parts.map((part, index) =>
          SecureStore.setItemAsync(key + ".chunk." + index, part)
        )
      );
      await SecureStore.setItemAsync(key + ".chunks", String(parts.length));
    }

    for (let index = value.length <= CHUNK_SIZE ? 0 : Math.ceil(value.length / CHUNK_SIZE); index < oldCount; index++) {
      await SecureStore.deleteItemAsync(key + ".chunk." + index).catch(() => undefined);
    }
  },
  async removeItem(key: string): Promise<void> {
    const count = Number(await SecureStore.getItemAsync(key + ".chunks") || 0);
    await SecureStore.deleteItemAsync(key).catch(() => undefined);
    await SecureStore.deleteItemAsync(key + ".chunks").catch(() => undefined);
    await Promise.all(
      Array.from({ length: Math.min(Math.max(count, 0), 20) }, (_, index) =>
        SecureStore.deleteItemAsync(key + ".chunk." + index).catch(() => undefined)
      )
    );
  }
};

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  console.warn(
    "Supabase mobile configuration is missing. Copy .env.example to .env before running the app."
  );
}

export const supabase = createClient(
  supabaseUrl || "https://btlhqtqmonwtnjjyfcce.supabase.co",
  supabasePublishableKey || "",
  {
    auth: {
      storage: secureStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false
    }
  }
);
