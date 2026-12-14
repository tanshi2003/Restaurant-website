// Public browser configuration. Only the Project URL and Publishable key belong here.
// Never add a Supabase Secret key or database password to this file.
window.RESTAURANT_APP_CONFIG = {
  supabaseUrl: "https://btlhqtqmonwtnjjyfcce.supabase.co",
  supabasePublishableKey: "sb_publishable_kc3u7RgeV-oFzFxVRO5SdQ_a_xpzidF",
  orderApiUrl: "https://btlhqtqmonwtnjjyfcce.supabase.co/functions/v1/restaurant-orders",
  // Order history is served by Supabase Edge Functions. Order placement remains disabled.
  ordersApiEnabled: true,
  // Keep placement disabled until prices and fulfilment are verified.
  orderPlacementEnabled: false
};
