import { createHmac, timingSafeEqual } from "node:crypto";

const SUPABASE_URL = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = String(process.env.SUPABASE_ANON_KEY || "");
const SUPABASE_SERVICE_ROLE_KEY = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "");
const RAZORPAY_KEY_ID = String(process.env.RAZORPAY_KEY_ID || "");
const RAZORPAY_KEY_SECRET = String(process.env.RAZORPAY_KEY_SECRET || "");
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
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    throw Object.assign(new Error("The order service is not fully configured."), { status: 503 });
  }
}

async function supabaseRest(path, options = {}) {
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    method: options.method || "GET",
    headers: {
      "apikey": SUPABASE_SERVICE_ROLE_KEY,
      "Authorization": "Bearer " + SUPABASE_SERVICE_ROLE_KEY,
      "Content-Type": "application/json",
      ...(options.prefer ? { "Prefer": options.prefer } : {}),
      ...(options.headers || {})
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {})
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) {
    console.error("Supabase REST error:", response.status, typeof data === "string" ? data.slice(0, 250) : JSON.stringify(data).slice(0, 500));
    throw Object.assign(new Error("The order service could not save your request."), { status: 502 });
  }
  return data;
}

async function getCustomer(request) {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match || !SUPABASE_URL || !SUPABASE_ANON_KEY) return null;

  const response = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { "apikey": SUPABASE_ANON_KEY, "Authorization": "Bearer " + match[1] },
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
    throw Object.assign(new Error("Online ordering is being prepared. The restaurant must verify its menu prices and enable order fulfilment before accepting orders."), { status: 503 });
  }

  const customer = cleanCustomer(body.customer);
  const paymentMethod = body.paymentMethod === "cod" ? "cod" : "razorpay";
  if (paymentMethod === "razorpay" && (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET)) {
    throw Object.assign(new Error("Online payments are not configured yet. Please choose cash on delivery or contact the restaurant."), { status: 503 });
  }

  const items = Array.isArray(body.items) ? body.items.slice(0, 40).map(item => ({
    id: Number(item?.id),
    quantity: Math.max(0, Math.min(20, Math.floor(Number(item?.quantity) || 0)))
  })).filter(item => Number.isSafeInteger(item.id) && item.id > 0 && item.quantity > 0) : [];

  if (!items.length) throw Object.assign(new Error("Your bag is empty. Add a dish before checkout."), { status: 400 });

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

  if (paymentMethod === "cod") {
    return {
      success: true,
      paymentMethod: "cod",
      orderId: order.order_id,
      total: order.total,
      currency: "INR",
      message: "Your order has been received. Pay in cash when it arrives."
    };
  }

  try {
    const razorpayResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Authorization": "Basic " + Buffer.from(RAZORPAY_KEY_ID + ":" + RAZORPAY_KEY_SECRET).toString("base64"),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        amount: Number(order.total) * 100,
        currency: "INR",
        receipt: "ss_" + String(order.order_id).replace(/-/g, "").slice(0, 32),
        notes: { restaurant_order_id: order.order_id, customer_id: user.id }
      })
    });

    const gatewayOrder = await razorpayResponse.json().catch(() => ({}));
    if (!razorpayResponse.ok || !gatewayOrder.id || Number(gatewayOrder.amount) !== Number(order.total) * 100) {
      console.error("Razorpay order creation failed:", razorpayResponse.status, gatewayOrder?.error?.description || "Unknown gateway error");
      throw new Error("The payment provider could not start checkout.");
    }

    await supabaseRest("orders?id=eq." + encodeURIComponent(order.order_id) + "&user_id=eq." + encodeURIComponent(user.id), {
      method: "PATCH",
      body: { razorpay_order_id: gatewayOrder.id }
    });

    return {
      success: true,
      paymentMethod: "razorpay",
      orderId: order.order_id,
      razorpayOrderId: gatewayOrder.id,
      amount: gatewayOrder.amount,
      currency: "INR",
      keyId: RAZORPAY_KEY_ID,
      customer: { name: customer.name, phone: customer.phone, email: user.email }
    };
  } catch (error) {
    await supabaseRest("orders?id=eq." + encodeURIComponent(order.order_id) + "&user_id=eq." + encodeURIComponent(user.id), {
      method: "PATCH",
      body: { payment_status: "failed", order_status: "cancelled" }
    }).catch(() => {});
    throw Object.assign(new Error(error.message || "The payment provider could not start checkout."), { status: 502 });
  }
}

async function verifyPayment(user, body) {
  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
    throw Object.assign(new Error("Online payments are not configured."), { status: 503 });
  }

  const orderId = String(body.orderId || "");
  const gatewayOrderId = String(body.razorpay_order_id || "");
  const paymentId = String(body.razorpay_payment_id || "");
  const signature = String(body.razorpay_signature || "");

  if (!/^[0-9a-f-]{36}$/i.test(orderId) || !gatewayOrderId || !paymentId || !/^[a-f0-9]{64}$/i.test(signature)) {
    throw Object.assign(new Error("The payment response is incomplete. Please contact the restaurant with your order details."), { status: 400 });
  }

  const rows = await supabaseRest("orders?select=id,total,razorpay_order_id,payment_status&user_id=eq." +
    encodeURIComponent(user.id) + "&id=eq." + encodeURIComponent(orderId) + "&limit=1");
  const order = Array.isArray(rows) ? rows[0] : null;
  if (!order || order.razorpay_order_id !== gatewayOrderId) {
    throw Object.assign(new Error("This payment does not match your order."), { status: 400 });
  }
  if (order.payment_status === "paid") {
    return { success: true, orderId: order.id, message: "Payment was already confirmed." };
  }

  const expected = createHmac("sha256", RAZORPAY_KEY_SECRET)
    .update(gatewayOrderId + "|" + paymentId)
    .digest("hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(signature, "hex");
  if (expectedBuffer.length !== receivedBuffer.length || !timingSafeEqual(expectedBuffer, receivedBuffer)) {
    throw Object.assign(new Error("Payment verification failed. No successful payment has been recorded."), { status: 400 });
  }

  const paymentResponse = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(paymentId), {
    headers: {
      "Authorization": "Basic " + Buffer.from(RAZORPAY_KEY_ID + ":" + RAZORPAY_KEY_SECRET).toString("base64")
    },
    cache: "no-store"
  });
  const payment = await paymentResponse.json().catch(() => ({}));
  if (!paymentResponse.ok || payment.order_id !== gatewayOrderId ||
      Number(payment.amount) !== Number(order.total) * 100 ||
      payment.currency !== "INR" || payment.status !== "captured") {
    throw Object.assign(new Error("The payment has not been captured yet. Check your payment status before retrying."), { status: 409 });
  }

  await supabaseRest("orders?id=eq." + encodeURIComponent(order.id) + "&user_id=eq." + encodeURIComponent(user.id), {
    method: "PATCH",
    body: {
      razorpay_payment_id: paymentId,
      payment_status: "paid",
      order_status: "confirmed"
    }
  });

  return { success: true, orderId: order.id, message: "Payment verified and your order is confirmed." };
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
      if (!body || typeof body !== "object") return json({ error: "The request was not valid JSON." }, 400, cors);

      if (body.action === "verify_payment") {
        const result = await verifyPayment(user, body);
        return json(result, 200, cors);
      }

      const result = await createCustomerOrder(user, body);
      return json(result, 200, cors);
    } catch (error) {
      const status = Number(error?.status) || 500;
      if (status >= 500) console.error("Orders API error:", error?.message || error);
      return json({ error: status === 500 ? "The order service is temporarily unavailable. Please try again." : String(error.message || "The request could not be completed.") }, status, cors || new Headers());
    }
  }
};
