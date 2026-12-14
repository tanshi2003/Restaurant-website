// Public browser configuration. Only the Project URL and Publishable key belong here.
// Never add a Supabase Secret key or database password to this file.
window.RESTAURANT_APP_CONFIG = {
  supabaseUrl: "https://btlhqtqmonwtnjjyfcce.supabase.co",
  supabasePublishableKey: "sb_publishable_kc3u7RgeV-oFzFxVRO5SdQ_a_xpzidF",
  orderApiUrl: "https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/restaurant-orders",
  // Website and mobile share the authenticated dine-in order endpoint.
  ordersApiEnabled: true,
  orderPlacementEnabled: true
};
