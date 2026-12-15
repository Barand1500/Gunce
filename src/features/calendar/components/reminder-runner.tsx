"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useModule } from "@/components/shell/shell-context";
import { useWorkspace } from "@/stores/workspace";
import { takeDueReminders } from "../actions";

/**
 * Takvim hatırlatmaları: açık sekmede dakikada bir sunucuya "vakti gelen var mı" diye sorar.
 * Gelen her hatırlatma için zil bildirimi sunucuda yazılır; burada toast gösterilir ve kabuk tazelenir.
 * TODO(Aşama 8): sunucudaki zamanlanmış iş (cron) gelince uygulama kapalıyken de bildirim düşecek;
 * bu bileşen yalnızca toast için kalacak.
 */
export function CalendarReminderRunner({ disabled }: { disabled?: boolean }) {
  const on = useModule("takvim");
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const busy = useRef(false);

  useEffect(() => {
    if (!on || disabled) return;
    const tick = async () => {
      if (busy.current || document.visibilityState === "hidden") return;
      busy.current = true;
      try {
        const r = await takeDueReminders();
        if (r.ok && r.due.length) {
          for (const d of r.due)
            toast(`⏰ ${d.title} · ${d.when}`, "info", { label: "Aç", run: () => router.push(d.href) });
          router.refresh();
        }
      } catch {
        // Ağ koptuysa bir sonraki turda yeniden denenir
      } finally {
        busy.current = false;
      }
    };
    const first = window.setTimeout(tick, 4000);
    const id = window.setInterval(tick, 30_000);
    const onVisible = () => document.visibilityState === "visible" && void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [on, disabled, router, toast]);
  return null;
}
