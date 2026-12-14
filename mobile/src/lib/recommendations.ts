import type { MenuDish } from "@/types/menu";

export type Pairing = { id: number; reason: string };
export type TasteGroup = "Spicy & Filling" | "Light & Refreshing" | "Sweet Cravings" | "Comfort Food" | "Quick Bites";
const norm = (dish: MenuDish) => [dish.name,dish.category,dish.section,dish.subcategory,dish.cuisine,dish.keywords,dish.description].filter(Boolean).join(" ").toLowerCase();
const kind = (dish: MenuDish) => {
  const t=norm(dish);
  if (/ice cream|gulab|jamun|brownie|cake|pastry|dessert|kulfi|waffle|sweet/.test(t)) return "dessert";
  if (/drinks?|beverages?|coffee|tea|juice|shake|lassi|mojito|lemonade|smoothie|soda|water/.test(t)) return "beverage";
  if (/raita|papad|naan|roti|paratha|bread|fries|dip|chutney|salad|side/.test(t)) return "side";
  if (/starter|tikka|kebab|tandoori|chilli|chili|manchurian|nachos|snack/.test(t)) return "starter";
  if (/pasta|noodle|biryani|rice|curry|paneer|dal|thali|burger|pizza|wrap|main course/.test(t)) return "main";
  if (/soup/.test(t)) return "soup";
  return "other";
};
const tastePatterns: Record<TasteGroup, RegExp> = {
  "Spicy & Filling": /spicy|chilli|chili|schezwan|peri peri|tandoori|tikka|kebab|noodle|biryani|curry|paneer|dal|thali|rice|manchurian|momo/,
  "Light & Refreshing": /juice|lemon|lime|salad|soup|lassi|buttermilk|mojito|watermelon|mint/,
  "Sweet Cravings": /cake|brownie|ice cream|pastry|dessert|gulab|kulfi|waffle|sweet/,
  "Comfort Food": /rice|biryani|pasta|noodle|soup|thali|curry|dal|paneer|pizza/,
  "Quick Bites": /sandwich|fries|nachos|burger|snack|wrap|roll|starter/
};
export function fallbackPairings(menu: MenuDish[], cart: MenuDish[], taste?: TasteGroup | null): Pairing[] {
  const ids=new Set(cart.map(d=>d.id));
  const vegOnly=cart.length>0&&cart.every(d=>d.diet==="veg");
  let pool=menu.filter(d=>!ids.has(d.id)&&d.diet!=="unknown"&&(!vegOnly||d.diet==="veg"));
  if(taste) pool=pool.filter(d=>(taste!== "Spicy & Filling" || kind(d)!=="beverage") && tastePatterns[taste].test(norm(d)));
  else {
    const cartKinds=cart.map(kind), cartText=cart.map(norm).join(" ");
    const hasMain=cartKinds.includes("main"), hasSide=cartKinds.includes("side"), hasDrink=cartKinds.includes("beverage"), hasDessert=cartKinds.includes("dessert");
    pool=pool.map(d=>{
      const k=kind(d),t=norm(d);let score=0;
      if(hasMain&&!hasSide&&k==="side")score+=12;
      if(hasMain&&!hasDrink&&k==="beverage"&&!/coffee/.test(t))score+=5;
      if(hasMain&&!hasDessert&&k==="dessert")score+=3;
      if(/pasta/.test(cartText)&&/garlic bread|bruschetta/.test(t))score+=15;
      if(/biryani/.test(cartText)&&/raita|papad/.test(t))score+=16;
      if(/paneer|tikka|tandoori/.test(cartText)&&/naan|roti|chutney|dal|jeera rice/.test(t))score+=15;
      if(/burger/.test(cartText)&&/fries|cheese dip|lemonade/.test(t))score+=15;
      if(hasSide&&!hasMain&&k==="main")score+=2;
      return {dish:d,score};
    }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.dish);
  }
  return pool.slice(0,6).map(d=>({id:d.id,reason:kind(d)==="dessert"?"A sweet finish after your savoury meal.":kind(d)==="side"?"A complementary side to round out your meal.":kind(d)==="beverage"?"A refreshing drink to enjoy alongside your meal.":"A flavourful addition that fits your order."}));
}
