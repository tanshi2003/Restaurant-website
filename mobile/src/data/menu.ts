import rawMenu from "./menu.json";
import type { MenuDish } from "@/types/menu";

export const menuItems = rawMenu as MenuDish[];
export const menuCategories = ["All", ...Array.from(new Set(menuItems.map((item) => item.category)))];
