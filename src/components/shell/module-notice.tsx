"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { isModuleId } from "@/lib/modules";
import { useWorkspace } from "@/stores/workspace";
import { moduleMeta } from "./modules-meta";
import { useShell } from "./shell-context";

/**
 * Kapalı bir modülün adresine gidilince sunucu panele döndürür (?kapali=<modül>).
 * Burada kişiye kısaca neden döndüğü söylenir; patrona açabileceği yer gösterilir. Adres temizlenir.
 */
export function ModuleNotice() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const { viewer } = useShell();
  const closed = params.get("kapali");

  useEffect(() => {
    if (!isModuleId(closed)) return;
    const { label } = moduleMeta(closed);
    const owner = viewer.role === "OWNER";
    toast(
      `${label} bu şirkette kapalı`,
      "info",
      owner ? { label: "Aç", run: () => router.push("/ayarlar?sekme=moduller") } : undefined,
    );
    const q = new URLSearchParams(params);
    q.delete("kapali");
    const qs = q.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [closed, params, pathname, router, toast, viewer.role]);

  return null;
}
