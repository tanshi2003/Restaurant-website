export type MenuDish = {
  id: number;
  name: string;
  category: string;
  cuisine: string;
  section: string;
  subcategory?: string;
  keywords?: string;
  aliases?: string;
  price: number;
  diet: "veg" | "nonveg" | "unknown";
  description: string;
  image: string;
  tag: string;
};

export type CartLine = {
  dishId: number;
  quantity: number;
};
