import { withSupabase } from "npm:@supabase/server";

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

function addCors(response: Response, headers: Headers): Response {
  const output = new Headers(response.headers);
  headers.forEach((value, key) => output.set(key, value));
  output.set("Cache-Control", "no-store");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: output
  });
}

const authenticatedHandler = withSupabase(
  { auth: "user" },
  async (request: Request, ctx) => {
    const userId = String(ctx.userClaims?.sub || "");
    if (!userId) {
      return Response.json({ error: "Please sign in to continue." }, { status: 401 });
    }

    if (request.method === "GET") {
      const { data, error } = await ctx.supabase
        .from("orders")
        .select("id,created_at,order_status,payment_status,payment_method,total,delivery_address,order_items(item_name,unit_price,quantity,line_total)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(25);

      if (error) {
        console.error("Order history query failed:", error.message);
        return Response.json({ error: "Your order history could not be loaded. Please try again." }, { status: 500 });
      }

      return Response.json({ orders: Array.isArray(data) ? data : [] });
    }

    if (request.method !== "POST") {
      return Response.json({ error: "Use GET to view order history or POST to place an order." }, { status: 405 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json({ error: "The request was not valid JSON." }, { status: 400 });
    }

    if (body.action === "verify_payment") {
      return Response.json({ error: "Online payment transactions are not enabled on this website." }, { status: 410 });
    }

    if (Deno.env.get("ORDERS_ENABLED") !== "true" || Deno.env.get("MENU_PRICES_VERIFIED") !== "true") {
      return Response.json({
        error: "Order placement is not enabled yet. The restaurant must verify menu prices and fulfilment details first."
      }, { status: 503 });
    }

    const rawCustomer = body.customer && typeof body.customer === "object" ? body.customer : {};
    const customer = {
      name: String(rawCustomer.name || "").trim().slice(0, 100),
      phone: String(rawCustomer.phone || "").trim().slice(0, 24),
      address: String(rawCustomer.address || "").trim().slice(0, 800)
    };
    const phoneDigits = customer.phone.replace(/\D/g, "");
    if (customer.name.length < 2 || phoneDigits.length < 10 || phoneDigits.length > 15 || customer.address.length < 10) {
      return Response.json({
        error: "Enter your name, a valid 10 to 15 digit phone number and a complete delivery address."
      }, { status: 400 });
    }

    const requestedItems = Array.isArray(body.items) ? body.items.slice(0, 40) : [];
    const items = requestedItems.map((item) => ({
      id: Number(item?.id),
      quantity: Math.floor(Number(item?.quantity) || 0)
    })).filter((item) =>
      Number.isSafeInteger(item.id) && item.id > 0 &&
      Number.isSafeInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 20
    );

    if (!items.length || items.length !== requestedItems.length) {
      return Response.json({ error: "Your bag is empty or contains an invalid item. Refresh it and try again." }, { status: 400 });
    }

    const paymentMethod = body.paymentMethod === "cod" ? "cod" : "online_ui";
    const { data, error } = await ctx.supabase.rpc("create_customer_order", {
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
      return Response.json({ error: safeMessage }, {
        status: error.code === "42501" ? 403 : 400
      });
    }

    const order = data && typeof data === "object" ? data : {};
    if (!order.order_id || !Number.isSafeInteger(Number(order.total))) {
      return Response.json({ error: "The restaurant could not confirm this order. Please try again." }, { status: 502 });
    }

    return Response.json({
      success: true,
      paymentMethod,
      paymentStatus: paymentMethod === "cod" ? "cod_due" : "unpaid",
      orderId: order.order_id,
      total: Number(order.total),
      currency: "INR",
      message: paymentMethod === "cod"
        ? "Your order has been received. Pay in cash on delivery."
        : "Your order has been received. No online payment was processed."
    });
  }
);

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") || "";
  const cors = buildCorsHeaders(origin);
  if (!cors) {
    return Response.json({ error: "This website is not allowed to use the order service." }, { status: 403 });
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }

  try {
    return addCors(await authenticatedHandler(request), cors);
  } catch (error) {
    console.error("Restaurant orders function failed:", error instanceof Error ? error.message : String(error));
    return json({ error: "The restaurant order service is temporarily unavailable." }, 500, cors);
  }
});
