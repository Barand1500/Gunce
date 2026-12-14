"use client";

import { useEffect, useState } from "react";

/**
 * Canlı saat. İlk değer sunucudan gelir (hidrasyon uyumu); tarayıcıda açıldıktan sonra
 * `everyMs` aralıkla güncellenir.
 */
export function useNow(initial: string, everyMs = 30_000) {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    const tick = () => setNow(new Date().toISOString());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, everyMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [everyMs]);
  return now;
}
