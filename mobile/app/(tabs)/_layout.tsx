import { Tabs, router } from "expo-router";
import { BottomTabBar } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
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
      tabBar={(props) => (
        <View>
          <BottomTabBar {...props} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open Olive food guide"
            onPress={() => router.push("/olive")}
            style={styles.oliveFab}
          >
            <Ionicons name="sparkles" color="#FFFFFF" size={23} />
          </Pressable>
        </View>
      )}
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

const styles = StyleSheet.create({
  oliveFab: {
    position: "absolute",
    right: 18,
    bottom: 78,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.green,
    borderWidth: 3,
    borderColor: theme.colors.white,
    elevation: 8,
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }
  }
});
