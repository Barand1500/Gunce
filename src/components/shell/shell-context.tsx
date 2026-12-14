"use client";

import { createContext, useContext } from "react";
import type { ShellData } from "@/server/repo";

const ShellContext = createContext<ShellData | null>(null);

export function ShellProvider({ value, children }: { value: ShellData; children: React.ReactNode }) {
  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

/** Oturumdaki kullanıcı, bildirimler, proje ve kişi listesi — kabuğun her yerinden erişilir. */
export function useShell() {
  const v = useContext(ShellContext);
  if (!v) throw new Error("useShell, ShellProvider içinde kullanılmalı");
  return v;
}
