"use client";

import { createContext, useContext } from "react";
import { useProfile } from "@/stores/profile";

/** Kişi adı → varsayılan avatar (sunucudan gelen kullanıcı kayıtları). */
const Registry = createContext<Record<string, string | undefined>>({});

export function AvatarRegistry({ map, children }: { map: Record<string, string | undefined>; children: React.ReactNode }) {
  return <Registry.Provider value={map}>{children}</Registry.Provider>;
}

/** Kişinin avatarı: önce kendi seçimi, yoksa kayıttaki varsayılan. */
export function useAvatarId(name: string) {
  const fromRegistry = useContext(Registry)[name];
  const chosen = useProfile((s) => s.avatars[name]);
  return chosen ?? fromRegistry;
}
