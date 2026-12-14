// @ts-nocheck
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = new Set([
  "https://tanshi2003.github.io",
  "http://localhost:8081",
  "http://localhost:19006"
]);
const MODEL = Deno.env.get("GEMINI_MODEL") || "gemini-2.0-flash";

function cors(origin: string | null): Record<string, string> | null {
  if (!origin) return {};
  const local = /^http:\/\/localhost(?::\d+)?$/i.test(origin);
  if (!ALLOWED_ORIGINS.has(origin) && !local) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
}
function norm(value: unknown) {
  return String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
}
function tags(d: any) {
  return norm([d.name, d.category, d.cat, d.section, d.subcategory, d.cuisine, d.keywords, d.description, d.desc].join(" "));
}
function kind(d: any) {
  const t = tags(d);
  if (/ice cream|gulab|jamun|brownie|cake|pastry|dessert|kulfi|waffle|sweet/.test(t)) return "dessert";
  if (/drinks?|beverages?|coffee|tea|juice|shake|lassi|mojito|lemonade|smoothie|soda|water/.test(t)) return "beverage";
  if (/raita|papad|naan|roti|paratha|bread|fries|dip|chutney|salad|garlic bread|bruschetta|side/.test(t)) return "side";
  if (/starter|tikka|kebab|tandoori|chilli|chili|manchurian|nachos|snack/.test(t)) return "starter";
  if (/pasta|noodle|biryani|rice|curry|paneer|dal|thali|burger|pizza|wrap|main course/.test(t)) return "main";
  if (/soup/.test(t)) return "soup";
  return "other";
}
function reasonFor(d: any, cart: any[]) {
  const k = kind(d);
  const cartKinds = cart.map(kind);
  if (k === "side") return "A complementary side to round out your main dish.";
  if (k === "starter") return "A flavourful start that fits the style of your order.";
  if (k === "beverage") return "A refreshing drink to enjoy alongside your meal.";
  if (k === "dessert") return "A sweet finish after your savoury meal.";
  if (k === "soup") return "A light, warming addition to your order.";
  if (k === "main" && cartKinds.includes("side")) return "Pairs naturally with the sides already in your bag.";
  return "A popular menu choice that complements your selection.";
}
function fallback(menu: any[], cart: any[], taste: string | null) {
  const ids = new Set(cart.map(x => Number(x.id)));
  const vegetarianOnly = cart.length > 0 && cart.every(x => x.diet === "veg");
  const cartKinds = cart.map(kind);
  const cartText = norm(cart.map(tags).join(" "));
  const tasteRules: Record<string, RegExp> = {
    "Spicy & Filling": /spicy|chilli|chili|schezwan|peri peri|tandoori|tikka|kebab|noodle|biryani|curry|paneer|dal|thali|rice|manchurian|momo/,
    "Light & Refreshing": /juice|lemon|lime|salad|soup|lassi|buttermilk|mojito|watermelon|mint/,
    "Sweet Cravings": /cake|brownie|ice cream|pastry|dessert|gulab|kulfi|waffle|sweet/,
    "Comfort Food": /rice|biryani|pasta|noodle|soup|thali|curry|dal|paneer|pizza/,
    "Quick Bites": /sandwich|fries|nachos|burger|snack|wrap|roll|starter/
  };
  let pool = menu.filter(d => !ids.has(Number(d.id)) && d.available !== false && d.imageStatus !== "deleted" && (!vegetarianOnly || d.diet === "veg") && d.diet !== "unknown");
  if (taste && tasteRules[taste]) {
    const rule = tasteRules[taste];
    pool = pool.filter(d => (taste !== "Spicy & Filling" || kind(d) !== "beverage") && rule.test(tags(d)));
  } else {
    const hasMain = cartKinds.includes("main");
    const hasSide = cartKinds.includes("side");
    const hasDessert = cartKinds.includes("dessert");
    const hasDrink = cartKinds.includes("beverage");
    pool = pool.map(d => {
      const k = kind(d), t = tags(d);
      let score = 0;
      if (hasMain && !hasSide && k === "side") score += 12;
      if (hasMain && !hasDrink && k === "beverage" && !/coffee/.test(t)) score += 5;
      if (hasMain && !hasDessert && k === "dessert") score += 3;
      if (/pasta/.test(cartText) && /garlic bread|bruschetta/.test(t)) score += 15;
      if (/biryani/.test(cartText) && /raita|papad/.test(t)) score += 16;
      if (/paneer|tikka|tandoori/.test(cartText) && /naan|roti|chutney|dal|jeera rice/.test(t)) score += 15;
      if (/burger/.test(cartText) && /fries|cheese dip|cold coffee|lemonade/.test(t)) score += 15;
      if (hasDessert && !hasDrink && k === "beverage") score += 2;
      if (hasSide && !hasMain && k === "main") score += 2;
      return { dish: d, score };
    }).filter(x => x.score > 0).sort((a,b) => b.score-a.score).map(x => x.dish);
  }
  return pool.slice(0, 6).map(d => ({
    id: Number(d.id),
    reason: reasonFor(d, cart)
  }));
}
async function generateWithGemini(menu: any[], cart: any[], taste: string | null, apiKey: string) {
  const allowed = fallback(menu, cart, taste);
  const allowIds = new Set(allowed.map(x => x.id));
  const cartIds = new Set(cart.map(x => Number(x.id)));
  const prompt = [
    "You are a restaurant menu pairing assistant. Recommend only IDs from the supplied eligible candidate list.",
    "Choose complementary food, not random products. Never recommend a dessert instead of a main, never recommend coffee just because it exists, never recommend meat to a vegetarian cart.",
    "Return strict JSON only: {\"items\":[{\"id\":number,\"reason\":\"short reason\"}]} with at most 6 items.",
    "Do not repeat cart IDs. Use the taste category only when provided.",
    "Taste category: " + (taste || "none"),
    "Cart: " + JSON.stringify(cart),
    "Eligible candidates: " + JSON.stringify(menu.filter(d => allowIds.has(Number(d.id)) && !cartIds.has(Number(d.id))).map(d => ({id:d.id,name:d.name,category:d.category||d.cat,section:d.section,subcategory:d.subcategory,cuisine:d.cuisine,diet:d.diet,description:d.description||d.desc,keywords:d.keywords})))
  ].join("\n");
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.25, responseMimeType: "application/json" } })
  });
  if (!response.ok) throw new Error("Gemini request failed");
  const data = await response.json();
  const raw = data.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") || "{}";
  const parsed = JSON.parse(raw);
  const menuById = new Map(menu.map(d => [Number(d.id), d]));
  const safe = (Array.isArray(parsed.items) ? parsed.items : []).filter((x: any) => allowIds.has(Number(x.id)) && !cartIds.has(Number(x.id))).slice(0,6);
  return safe.map((x: any) => ({
    id: Number(x.id),
    reason: String(x.reason || reasonFor(menuById.get(Number(x.id)), cart)).slice(0,120)
  }));
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = cors(origin);
  if (headers === null) return new Response("Origin not allowed", { status: 403 });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...headers, "Content-Type": "application/json" } });
  try {
    const body = await req.json();
    const menu = Array.isArray(body.menu) ? body.menu.slice(0, 500) : [];
    const cart = Array.isArray(body.cart) ? body.cart.slice(0, 50) : [];
    const taste = typeof body.taste === "string" ? body.taste : null;
    const ids = new Set(cart.map(x => Number(x.id)));
    const cleanMenu = menu.filter(d => Number.isFinite(Number(d.id)) && d.available !== false && d.imageStatus !== "deleted" && Number(d.price) >= 0);
    const cleanCart = cart.map(x => cleanMenu.find(d => Number(d.id) === Number(x.id))).filter(Boolean);
    let items = fallback(cleanMenu, cleanCart, taste);
    let source = "rules";
    const key = Deno.env.get("GEMINI_API_KEY");
    if (key) {
      try {
        items = await generateWithGemini(cleanMenu, cleanCart, taste, key);
        source = "gemini";
      } catch (_) {
        source = "rules";
      }
    }
    const menuById = new Map(cleanMenu.map(d => [Number(d.id), d]));
    const responseItems = items.filter(x => !ids.has(x.id)).map(x => ({ ...x, dish: menuById.get(x.id) })).filter(x => x.dish);
    return new Response(JSON.stringify({ recommendations: responseItems, source, aiConfigured: Boolean(key) }), {
      status: 200, headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" }
    });
  } catch (_) {
    return new Response(JSON.stringify({ recommendations: [], source: "rules", error: "Could not build recommendations" }), {
      status: 400, headers: { ...headers, "Content-Type": "application/json" }
    });
  }
});