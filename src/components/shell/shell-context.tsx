"use client";

import { createContext, useContext, useMemo } from "react";
import { AvatarRegistry } from "@/components/avatars/avatar-registry";
import type { ShellData } from "@/server/repo";

const ShellContext = createContext<ShellData | null>(null);

export function ShellProvider({ value, children }: { value: ShellData; children: React.ReactNode }) {
  const avatars = useMemo(() => Object.fromEntries(value.users.map((u) => [u.name, u.avatar])), [value.users]);
  return (
    <ShellContext.Provider value={value}>
      <AvatarRegistry map={avatars}>{children}</AvatarRegistry>
    </ShellContext.Provider>
  );
}

/** Oturumdaki kullanıcı, bildirimler, proje ve kişi listesi — kabuğun her yerinden erişilir. */
export function useShell() {
  const v = useContext(ShellContext);
  if (!v) throw new Error("useShell, ShellProvider içinde kullanılmalı");
  return v;
}
