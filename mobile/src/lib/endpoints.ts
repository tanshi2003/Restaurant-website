export const ENDPOINTS = {
  oliveChat:
    process.env.EXPO_PUBLIC_OLIVE_CHAT_URL ||
    "https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/olive-chat",
  orderHistory:
    process.env.EXPO_PUBLIC_ORDER_FUNCTION_URL ||
    "https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/restaurant-orders"
} as const;

export const WEBSITE_BASE =
  "https://tanshi2003.github.io/Restaurant-website/";
