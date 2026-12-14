const SUPABASE_URL = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
// Prefer current Supabase key names. Legacy variables remain as a temporary fallback.
const SUPABASE_PUBLISHABLE_KEY = String(process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || "");
const SUPABASE_SECRET_KEY = String(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "");

const baseOrigins = [
  "https://tanshi2003.github.io",
  "https://restaurant-website-psi-umber.vercel.app",
  "http://localhost:8000",
  "http://127.0.0.1:8000"
];
const allowedOrigins = new Set([
  ...baseOrigins,
  ...String(process.env.APP_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean)
]);

function corsFor(origin) {
  if (origin && !allowedOrigins.has(origin)) return null;
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin"
  });
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  return headers;
}

function json(data, status = 200, headers = new Headers()) {
  const out = new Headers(headers);
  out.set("Content-Type", "application/json; charset=utf-8");
  out.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data), { status, headers: out });
}

function requireServerConfig() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_SECRET_KEY) {
    throw Object.assign(new Error("The customer order service is not fully configured."), { status: 503 });
  }
}

async function supabaseRest(path, options = {}) {
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    method: options.method || "GET",
    headers: {
      "apikey": SUPABASE_SECRET_KEY,
      "Authorization": "Bearer " + SUPABASE_SECRET_KEY,
      "Content-Type": "application/json",
      ...(options.prefer ? { "Prefer": options.prefer } : {}),
      ...(options.headers || {})
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {})
  });
  const responseText = await response.text();
  let data = null;
  try { data = responseText ? JSON.parse(responseText) : null; }
  catch { data = responseText; }
  if (!response.ok) {
    console.error("Supabase REST error:", response.status,
      typeof data === "string" ? data.slice(0, 250) : JSON.stringify(data).slice(0, 500));
    throw Object.assign(new Error("The order service could not save your request."), { status: 502 });
  }
  return data;
}

async function getCustomer(request) {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const response = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { "apikey": SUPABASE_PUBLISHABLE_KEY, "Authorization": "Bearer " + match[1] },
    cache: "no-store"
  });
  if (!response.ok) return null;
  const user = await response.json().catch(() => null);
  if (!user || !user.id || !user.email) return null;
  return user;
}

function cleanCustomer(raw) {
  const name = String(raw?.name || "").trim().slice(0, 100);
  const phone = String(raw?.phone || "").trim().slice(0, 24);
  const address = String(raw?.address || "").trim().slice(0, 800);
  if (name.length < 2 || phone.replace(/\D/g, "").length < 10 || address.length < 10) {
    throw Object.assign(new Error("Enter your name, a valid phone number and a complete delivery address."), { status: 400 });
  }
  return { name, phone, address };
}

async function loadOrders(user) {
  const query = "orders?select=id,created_at,order_status,payment_status,payment_method,total,delivery_address,order_items(item_name,unit_price,quantity,line_total)" +
    "&user_id=eq." + encodeURIComponent(user.id) + "&order=created_at.desc&limit=25";
  return await supabaseRest(query);
}

async function createCustomerOrder(user, body) {
  if (String(process.env.ORDERS_ENABLED || "").toLowerCase() !== "true" ||
      String(process.env.MENU_PRICES_VERIFIED || "").toLowerCase() !== "true") {
    throw Object.assign(new Error("Online ordering is not enabled yet. The restaurant must verify its menu prices and fulfilment details first."), { status: 503 });
  }

  const customer = cleanCustomer(body.customer);
  const paymentMethod = body.paymentMethod === "cod" ? "cod" : "online_ui";

  const items = Array.isArray(body.items) ? body.items.slice(0, 40).map(item => ({
    id: Number(item?.id),
    quantity: Math.max(0, Math.min(20, Math.floor(Number(item?.quantity) || 0)))
  })).filter(item => Number.isSafeInteger(item.id) && item.id > 0 && item.quantity > 0) : [];

  if (!items.length) {
    throw Object.assign(new Error("Your bag is empty. Add a dish before checkout."), { status: 400 });
  }

  const order = await supabaseRest("rpc/create_customer_order", {
    method: "POST",
    body: {
      p_user_id: user.id,
      p_customer_name: customer.name,
      p_customer_phone: customer.phone,
      p_delivery_address: customer.address,
      p_payment_method: paymentMethod,
      p_items: items
    }
  });

  if (!order || !order.order_id || !Number.isSafeInteger(Number(order.total))) {
    throw Object.assign(new Error("The restaurant could not create this order. Please try again."), { status: 502 });
  }

  return {
    success: true,
    paymentMethod,
    paymentStatus: paymentMethod === "cod" ? "cod_due" : "unpaid",
    orderId: order.order_id,
    total: order.total,
    currency: "INR",
    message: paymentMethod === "cod"
      ? "Your order has been received. Pay in cash when it arrives."
      : "Your order has been received. No online payment was processed. The restaurant will confirm how payment should be arranged."
  };
}

export default {
  async fetch(request) {
    const origin = request.headers.get("origin") || "";
    const cors = corsFor(origin);
    if (cors === null) return json({ error: "This website is not allowed to use the order service." }, 403);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    try {
      requireServerConfig();
      const user = await getCustomer(request);
      if (!user) return json({ error: "Please sign in to continue." }, 401, cors);

      if (request.method === "GET") {
        const orders = await loadOrders(user);
        return json({ orders: Array.isArray(orders) ? orders : [] }, 200, cors);
      }

      if (request.method !== "POST") {
        return json({ error: "Use GET to view your orders or POST to place an order." }, 405, cors);
      }

      const body = await request.json().catch(() => null);
      if (!body || typeof body !== "object") {
        return json({ error: "The request was not valid JSON." }, 400, cors);
      }
      if (body.action === "verify_payment") {
        return json({ error: "Online payment transactions are not enabled on this website." }, 410, cors);
      }

      const result = await createCustomerOrder(user, body);
      return json(result, 200, cors);
    } catch (error) {
      const status = Number(error?.status) || 500;
      if (status >= 500) console.error("Orders API error:", error?.message || error);
      return json({
        error: status === 500
          ? "The order service is temporarily unavailable. Please try again."
          : String(error.message || "The request could not be completed.")
      }, status, cors || new Headers());
    }
  }
};
