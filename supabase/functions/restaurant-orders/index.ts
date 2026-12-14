import { createClient } from "@supabase/supabase-js";

const allowedOrigins = new Set([
  "https://tanshi2003.github.io",
  "http://localhost:3000",
  "http://localhost:8000",
  "http://127.0.0.1:8000"
]);

function buildCorsHeaders(origin: string): Headers | null {
  if (origin && !allowedOrigins.has(origin)) return null;
  const headers = new Headers({
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  });
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

function json(data: unknown, status: number, headers: Headers): Response {
  const output = new Headers(headers);
  output.set("Content-Type", "application/json; charset=utf-8");
  output.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data), { status, headers: output });
}

function getPublishableKey(): string {
  const keyMap = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "";
  if (keyMap) {
    try {
      const parsed = JSON.parse(keyMap) as Record<string, unknown>;
      const defaultKey = parsed.default;
      if (typeof defaultKey === "string" && defaultKey.trim()) return defaultKey.trim();
      const firstKey = Object.values(parsed).find((value) => typeof value === "string" && value.trim());
      if (typeof firstKey === "string") return firstKey.trim();
    } catch (error) {
      console.error("Could not read Supabase publishable-key configuration:", error instanceof Error ? error.message : String(error));
    }
  }
  return String(Deno.env.get("SUPABASE_ANON_KEY") || "").trim();
}

function createUserClient(authHeader: string) {
  const url = String(Deno.env.get("SUPABASE_URL") || "").trim();
  const key = getPublishableKey();
  if (!url || !key) throw new Error("Supabase URL or publishable key is not configured.");

  return createClient(url, key, {
    global: {
      headers: { Authorization: authHeader }
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false
    }
  });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") || "";
  const cors = buildCorsHeaders(origin);
  if (!cors) {
    return Response.json({ error: "This website is not allowed to use the order service." }, { status: 403 });
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }

  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.match(/^Bearer\\s+(.+)$/i)?.[1]?.trim();
  if (!token) {
    return json({ error: "Please sign in again to view your orders." }, 401, cors);
  }

  try {
    const supabase = createUserClient(authHeader);
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user?.id) {
      return json({ error: "Your sign-in session could not be verified. Please sign in again." }, 401, cors);
    }
    const userId = user.id;

    if (request.method === "GET") {
      const { data, error } = await supabase
        .from("orders")
        .select("id,created_at,order_status,payment_status,payment_method,total,delivery_address,order_items(item_name,unit_price,quantity,line_total)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(25);

      if (error) {
        console.error("Order history query failed:", error.message);
        return json({ error: "Your order history could not be loaded. Please try again." }, 500, cors);
      }

      return json({ orders: Array.isArray(data) ? data : [] }, 200, cors);
    }

    if (request.method !== "POST") {
      return json({ error: "Use GET to view order history or POST to place an order." }, 405, cors);
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({ error: "The request was not valid JSON." }, 400, cors);
    }

    if (body.action === "verify_payment") {
      return json({ error: "Online payment transactions are not enabled on this website." }, 410, cors);
    }

    if (Deno.env.get("ORDERS_ENABLED") !== "true" || Deno.env.get("MENU_PRICES_VERIFIED") !== "true") {
      return json({
        error: "Order placement is not enabled yet. The restaurant must verify menu prices and fulfilment details first."
      }, 503, cors);
    }

    const rawCustomer = body.customer && typeof body.customer === "object" ? body.customer : {};
    const customer = {
      name: String(rawCustomer.name || "").trim().slice(0, 100),
      phone: String(rawCustomer.phone || "").trim().slice(0, 24),
      address: String(rawCustomer.address || "").trim().slice(0, 800)
    };
    const phoneDigits = customer.phone.replace(/\\D/g, "");
    if (customer.name.length < 2 || phoneDigits.length < 10 || phoneDigits.length > 15 || customer.address.length < 10) {
      return json({
        error: "Enter your name, a valid 10 to 15 digit phone number and a complete delivery address."
      }, 400, cors);
    }

    const requestedItems = Array.isArray(body.items) ? body.items.slice(0, 40) : [];
    const items = requestedItems.map((item: Record<string, unknown>) => ({
      id: Number(item?.id),
      quantity: Math.floor(Number(item?.quantity) || 0)
    })).filter((item: { id: number; quantity: number }) =>
      Number.isSafeInteger(item.id) && item.id > 0 &&
      Number.isSafeInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 20
    );

    if (!items.length || items.length !== requestedItems.length) {
      return json({ error: "Your bag is empty or contains an invalid item. Refresh it and try again." }, 400, cors);
    }

    const paymentMethod = body.paymentMethod === "cod" ? "cod" : "online_ui";
    const { data, error } = await supabase.rpc("create_customer_order", {
      p_user_id: userId,
      p_customer_name: customer.name,
      p_customer_phone: customer.phone,
      p_delivery_address: customer.address,
      p_payment_method: paymentMethod,
      p_items: items
    });

    if (error) {
      console.error("Order creation failed:", error.code, error.message);
      const safeMessage = error.code === "42501"
        ? "Your account is not authorised to create this order."
        : error.message || "The restaurant could not create this order. Please try again.";
      return json({ error: safeMessage }, error.code === "42501" ? 403 : 400, cors);
    }

    const order = data && typeof data === "object" ? data : {};
    if (!order.order_id || !Number.isSafeInteger(Number(order.total))) {
      return json({ error: "The restaurant could not confirm this order. Please try again." }, 502, cors);
    }

    return json({
      success: true,
      paymentMethod,
      paymentStatus: paymentMethod === "cod" ? "cod_due" : "unpaid",
      orderId: order.order_id,
      total: Number(order.total),
      currency: "INR",
      message: paymentMethod === "cod"
        ? "Your order has been received. Pay in cash on delivery."
        : "Your order has been received. No online payment was processed."
    }, 200, cors);
  } catch (error) {
    console.error("Restaurant orders function failed:", error instanceof Error ? error.message : String(error));
    return json({ error: "The restaurant order service is temporarily unavailable." }, 500, cors);
  }
});
