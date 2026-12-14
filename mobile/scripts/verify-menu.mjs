import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const websiteSource = await readFile(resolve(root, "menu-data.js"), "utf8");
const start = websiteSource.indexOf("[");
const end = websiteSource.indexOf("];", start);

assert.ok(start >= 0 && end > start, "Could not locate the website MENU_ITEMS array.");

const sourceItems = JSON.parse(websiteSource.slice(start, end + 1));
const expected = sourceItems
  .filter((dish) => dish.imageStatus === "ready" && dish.available !== false)
  .map((dish) => ({
    id: dish.id,
    name: dish.name,
    category: dish.cat,
    cuisine: dish.cuisine || "",
    section: dish.section || "",
    subcategory: dish.subcategory || "",
    keywords: dish.keywords || "",
    aliases: dish.aliases || "",
    price: dish.price,
    diet: ["veg", "nonveg", "unknown"].includes(dish.diet) ? dish.diet : "unknown",
    description: dish.desc || "",
    image: dish.img,
    tag: dish.tag || ""
  }));

const mobileItems = JSON.parse(await readFile(resolve(root, "mobile/src/data/menu.json"), "utf8"));
assert.equal(mobileItems.length, expected.length, "Website and mobile menu counts do not match.");

const fields = [
  "id", "name", "category", "cuisine", "section", "subcategory",
  "keywords", "aliases", "price", "diet", "description", "image", "tag"
];

for (let index = 0; index < expected.length; index += 1) {
  for (const field of fields) {
    assert.deepEqual(
      mobileItems[index]?.[field],
      expected[index]?.[field],
      `Menu mismatch at row ${index + 1}, field "${field}" (dish ID ${expected[index]?.id}).`
    );
  }
}

const categories = [...new Set(mobileItems.map((dish) => dish.category))].sort();
const dietCounts = mobileItems.reduce((counts, dish) => {
  counts[dish.diet] = (counts[dish.diet] || 0) + 1;
  return counts;
}, {});

console.log(`Menu parity passed: ${mobileItems.length} dishes across ${categories.length} categories.`);
console.log(`Dietary labels: ${JSON.stringify(dietCounts)}`);
