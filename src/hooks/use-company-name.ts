"use client";

import { useEffect, useState } from "react";
import { useSettings } from "@/stores/settings";

/**
 * Şirket adı (Ayarlar › Şirket). Hiçbir yerde koda gömülü değil: boşsa "" döner ve çağıran yer onu gizler.
 *
 * Ayarlar tarayıcıda saklanır ve sayfa açıldıktan sonra okunur (skipHydration). Kabuk (AppShell) dışındaki
 * ekranlarda (giriş, davet) okumayı bu hook başlatır; okunana kadar "" döner, sunucu çizimiyle uyuşmazlık olmaz.
 * TODO(Aşama 1): şirket adı sunucudan gelecek.
 */
export function useCompanyName() {
  const name = useSettings((s) => s.company.name);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    const p = useSettings.persist.hasHydrated() ? undefined : useSettings.persist.rehydrate();
    void Promise.resolve(p).then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, []);
  return ready ? name.trim() : "";
}
