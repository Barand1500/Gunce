"use client";

import { useEffect } from "react";
import { StatusPage } from "@/features/guni/status-page";

/** Sayfa düzeyinde beklenmedik hata: Güni düşünceli, "Tekrar dene". */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage
      code="500"
      mood="think"
      title="Bir şeyler ters gitti"
      text="Küçük bir tökezleme oldu. Bir kez daha denersek büyük ihtimalle düzelir."
      primary={{ label: "Tekrar dene", onClick: () => retry() }}
      secondary={{ label: "Panele dön", href: "/panel" }}
    />
  );
}
