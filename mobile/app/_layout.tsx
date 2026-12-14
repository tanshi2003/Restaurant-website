import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "@/providers/AuthProvider";
import { theme } from "@/constants/theme";

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.paper }
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="checkout" options={{ presentation: "card" }} />
        <Stack.Screen name="order-confirmation" options={{ presentation: "card" }} />
        <Stack.Screen name="dish/[id]" options={{ presentation: "card" }} />
        <Stack.Screen name="olive" options={{ presentation: "modal" }} />
      </Stack>
    </AuthProvider>
  );
}
