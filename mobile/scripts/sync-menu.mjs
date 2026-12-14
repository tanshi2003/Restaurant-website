import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const websiteMenuPath = resolve(here, "../../menu-data.js");
const mobileMenuPath = resolve(here, "../src/data/menu.json");

const source = await readFile(websiteMenuPath, "utf8");
const start = source.indexOf("[");
const end = source.indexOf("];", start);
if (start < 0 || end < 0) {
  throw new Error("Could not find the MENU_ITEMS array in ../menu-data.js");
}

const allItems = JSON.parse(source.slice(start, end + 1));
const hiddenCategories = new Set([
  "Sushi & Asian",
  "Seafood",
  "Extras & Add-ons",
  "Kids",
  "Café & Fast Food",
  "Café Favourites"
]);

const visibleItems = allItems
  .filter((dish) =>
    dish.diet !== "nonveg" &&
    dish.imageStatus === "ready" &&
    dish.available !== false &&
    !hiddenCategories.has(dish.cat)
  )
  .map((dish) => ({
    id: dish.id,
    name: dish.name,
    category: dish.cat,
    cuisine: dish.cuisine || "",
    section: dish.section || "",
    price: dish.price,
    diet: dish.diet === "veg" ? "veg" : "unknown",
    description: dish.desc || "",
    image: dish.img,
    tag: dish.tag || ""
  }));

await writeFile(mobileMenuPath, JSON.stringify(visibleItems, null, 2) + "\n", "utf8");
console.log(`Synced ${visibleItems.length} customer-visible dishes to src/data/menu.json.`);
