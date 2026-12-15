"use client";

import { createContext, useContext, useMemo } from "react";
import { AvatarRegistry } from "@/components/avatars/avatar-registry";
import type { ModuleId, ModuleState } from "@/lib/modules";
import type { ShellData } from "@/server/repo";

/** Kabuğun verisi + şirketin açık/kapalı modülleri (Ayarlar › Modüller) */
export type ShellValue = ShellData & { modules: ModuleState };

const ShellContext = createContext<ShellValue | null>(null);

export function ShellProvider({ value, children }: { value: ShellValue; children: React.ReactNode }) {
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

/** Modül açık mı? Kabuk dışında (ör. hata sayfası) çağrılırsa açık sayılır. */
export function useModule(id: ModuleId) {
  return useContext(ShellContext)?.modules[id] ?? true;
}

/** Şirketin tüm modül durumu (kabuk dışında: hepsi açık) */
export function useModules(): ModuleState | null {
  return useContext(ShellContext)?.modules ?? null;
}
