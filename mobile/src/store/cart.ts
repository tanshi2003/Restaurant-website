import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartLine } from "@/types/menu";

type CartState = {
  items: Record<number, number>;
  addItem: (dishId: number, quantity?: number) => void;
  setQuantity: (dishId: number, quantity: number) => void;
  removeItem: (dishId: number) => void;
  clearCart: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: {},
      addItem: (dishId, quantity = 1) =>
        set((state) => ({
          items: {
            ...state.items,
            [dishId]: Math.min(30, (state.items[dishId] || 0) + quantity)
          }
        })),
      setQuantity: (dishId, quantity) =>
        set((state) => {
          const items = { ...state.items };
          if (quantity <= 0) delete items[dishId];
          else items[dishId] = Math.min(30, Math.floor(quantity));
          return { items };
        }),
      removeItem: (dishId) =>
        set((state) => {
          const items = { ...state.items };
          delete items[dishId];
          return { items };
        }),
      clearCart: () => set({ items: {} })
    }),
    {
      name: "saffron-stone-mobile-bag",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ items: state.items }) as CartState
    }
  )
);

export function getCartLines(items: Record<number, number>): CartLine[] {
  return Object.entries(items).map(([dishId, quantity]) => ({
    dishId: Number(dishId),
    quantity
  }));
}
