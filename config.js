// Public browser configuration. Only the Project URL and Publishable key belong here.
// Never add a Supabase Secret key or database password to this file.
window.RESTAURANT_APP_CONFIG = {
  supabaseUrl: "https://btlhqtqmonwtnjjyfcce.supabase.co",
  supabasePublishableKey: "sb_publishable_kc3u7RgeV-oFzFxVRO5SdQ_a_xpzidF",
  orderApiUrl: "https://restaurant-website-psi-umber.vercel.app/api/orders",
  // Turn these on only after the Vercel server-side Supabase variables are configured.
  ordersApiEnabled: false,
  // Keep placement disabled until prices and fulfilment are verified.
  orderPlacementEnabled: false
};
