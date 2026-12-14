import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/constants/theme";

const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: "home-outline",
  menu: "restaurant-outline",
  bag: "bag-handle-outline",
  orders: "receipt-outline",
  account: "person-circle-outline"
};

const labels: Record<string, string> = {
  index: "Home",
  menu: "Menu",
  bag: "Bag",
  orders: "Orders",
  account: "Account"
};

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.colors.green,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarLabel: labels[route.name] ?? route.name,
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700", paddingBottom: 4 },
        tabBarStyle: {
          height: 66,
          paddingTop: 8,
          paddingBottom: 7,
          backgroundColor: theme.colors.white,
          borderTopColor: theme.colors.line
        },
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={icons[route.name] ?? "ellipse-outline"} color={String(color)} size={size + 2} />
        )
      })}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="menu" />
      <Tabs.Screen name="bag" />
      <Tabs.Screen name="orders" />
      <Tabs.Screen name="account" />
    </Tabs>
  );
}
