"use client";

import { useEffect } from "react";
import { GuniEmpty } from "@/features/guni/empty";

/** Panel içindeki bir sayfa hata verirse: menü ve üst bar yerinde kalır, içerikte Güni. */
export default function PanelError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-h-[60vh] place-items-center">
      <GuniEmpty
        size="lg"
        mood="think"
        title="Bu sayfa bir an takıldı"
        text="Küçük bir tökezleme oldu. Bir kez daha denersek büyük ihtimalle düzelir."
        action={{ label: "Tekrar dene", onClick: () => retry() }}
      />
    </div>
  );
}
