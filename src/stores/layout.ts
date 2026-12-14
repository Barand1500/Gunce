"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Masaüstü sol menü: tam · dar (yalnız simgeler) · gizli (kenara gelince süzülür) */
export type MenuMode = "full" | "mini" | "hidden";

type State = {
  menu: MenuMode;
  /** Gizlemeden önceki görünür hal (Ctrl B geri getirirken) */
  lastVisible: Exclude<MenuMode, "hidden">;
  setMenu: (m: MenuMode) => void;
  toggleHidden: () => void;
};

export const useLayout = create<State>()(
  persist(
    (set, get) => ({
      menu: "full",
      lastVisible: "full",
      setMenu: (menu) => set(menu === "hidden" ? { menu } : { menu, lastVisible: menu }),
      toggleHidden: () => {
        const { menu, lastVisible } = get();
        set(menu === "hidden" ? { menu: lastVisible } : { menu: "hidden" });
      },
    }),
    { name: "gunce-layout", skipHydration: true },
  ),
);

export const MENU_WIDTH: Record<MenuMode, number> = { full: 272, mini: 88, hidden: 0 };
