import { readFile } from "node:fs/promises";
import vm from "node:vm";

const url = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const key = String(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "");
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SECRET_KEY before running this script.");
  process.exit(1);
}

const source = await readFile(new URL("../menu-data.js", import.meta.url), "utf8");
const sandbox = { window: {} };
vm.runInNewContext(source, sandbox, { timeout: 5000 });
const sourceItems = sandbox.window.MENU_ITEMS;
if (!Array.isArray(sourceItems) || !sourceItems.length) throw new Error("menu-data.js did not expose MENU_ITEMS.");

const rows = sourceItems
  .filter(item => item && item.id && item.name && Number.isSafeInteger(Number(item.price)) &&
    item.price >= 0 && item.imageStatus === "ready" && item.available !== false)
  .map(item => ({
    id: Number(item.id),
    name: String(item.name).slice(0, 160),
    category: String(item.cat || "").slice(0, 100),
    section: String(item.section || "").slice(0, 120),
    price: Number(item.price),
    diet: ["veg", "nonveg", "unknown"].includes(item.diet) ? item.diet : "unknown",
    available: true,
    updated_at: new Date().toISOString()
  }));

const batchSize = 100;
for (let offset = 0; offset < rows.length; offset += batchSize) {
  const batch = rows.slice(offset, offset + batchSize);
  const response = await fetch(url + "/rest/v1/menu_items?on_conflict=id", {
    method: "POST",
    headers: {
      "apikey": key,
      "Authorization": "Bearer " + key,
      "Content-Type": "application/json",
      "Prefer": "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify(batch)
  });
  if (!response.ok) {
    console.error("Menu sync failed at batch " + (offset / batchSize + 1) + ":", await response.text());
    process.exit(1);
  }
  console.log("Synced " + Math.min(offset + batch.length, rows.length) + " / " + rows.length + " menu items");
}
console.log("Menu sync complete. Verify all prices before enabling live orders.");
