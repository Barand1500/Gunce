"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useIsDesktop } from "@/hooks/use-media";
import type { ChatData } from "@/server/repo";
import { useShell } from "@/components/shell/shell-context";
import { dmWith, ensureDm, useThreads } from "../model";
import { useChat } from "../store";
import { ThreadList } from "./thread-list";
import { ThreadPane } from "./thread-pane";

/**
 * Sohbet: masaüstünde iki bölmeli (liste + konuşma), mobilde liste → tam ekran konuşma.
 * Açık konuşma adres çubuğunda tutulur: /sohbet?k=dm-u-elif
 */
export function ChatView({ data }: { data: ChatData }) {
  // Hazır yanıtlar, sabitlemeler, gruplar tarayıcıdan — hidrasyondan sonra
  useEffect(() => {
    useChat.persist.rehydrate();
  }, []);
  const infos = useThreads(data);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const desktop = useIsDesktop();
  const viewOnly = !!useShell().impersonator;
  const viewerId = data.viewer.id;
  const k = params.get("k");
  // Karar defterinden gelindiyse: bu mesaja kayılır
  const focusId = params.get("m") ?? undefined;
  /**
   * "Mesaj" düğmeleri (Canlı takip, Ekip, El kitabı) kişiye `?k=dm-<kişi>` ile gelir. Konuşma
   * kimlikleri bakana göre değiştiği için kişiyle olan birebir sohbet aranır; yoksa aşağıda kurulur.
   */
  const target = k?.startsWith("dm-") ? k.slice(3) : undefined;
  const person = target && target !== viewerId ? data.users.find((u) => u.id === target) : undefined;
  const active = (person && dmWith(infos, person.id)) || infos.find((i) => i.thread.id === k);
  // Masaüstünde seçim yoksa ilk (sabitlenmiş) konuşma gösterilir
  const desktopShown = active ?? infos[0];

  const select = (id: string) => router.replace(`${pathname}?k=${id}`, { scroll: false });
  const back = () => router.replace(pathname, { scroll: false });

  // Kişiyle henüz konuşma yoksa açılır (bakış modunda özel yazışma kurulmaz)
  useEffect(() => {
    if (!person || active || viewOnly) return;
    const id = ensureDm(infos, viewerId, person.id);
    router.replace(`${pathname}?k=${id}`, { scroll: false });
  }, [person, active, viewOnly, infos, viewerId, router, pathname]);

  return (
    // Sayfa kaymaz: mobilde üst bar ile alt menü arasına sabitlenir, masaüstünde
    // üst barın altını tam doldurur (main'in alt boşluğu -mb ile dengelenir). Yalnızca listeler kayar.
    <div className="lg:-mb-6">
      <div className="fixed inset-x-0 top-[calc(max(env(safe-area-inset-top),0.75rem)+3.3rem)] bottom-0 z-10 flex flex-col overflow-hidden bg-card pb-[calc(max(env(safe-area-inset-bottom),0.75rem)+4.75rem)] lg:static lg:h-[calc(100dvh-6.75rem)] lg:flex-row lg:rounded-2xl lg:border lg:border-border lg:pb-0 lg:shadow-soft">
        <aside className="flex min-h-0 flex-1 flex-col lg:w-[340px] lg:flex-none lg:shrink-0 lg:border-r lg:border-border">
          <ThreadList infos={infos} data={data} activeId={desktop ? desktopShown?.thread.id : active?.thread.id} onSelect={select} />
        </aside>
        <section className="hidden min-h-0 min-w-0 flex-1 lg:block">
          {desktop && desktopShown && <ThreadPane key={desktopShown.thread.id} info={desktopShown} data={data} focusId={desktopShown === active ? focusId : undefined} />}
        </section>
      </div>

      {/* Mobil: tam ekran konuşma (üst bar ile alt menü arasına yerleşir) */}
      <AnimatePresence>
        {active && !desktop && (
          <motion.div
            key={active.thread.id}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 40 }}
            className="fixed inset-x-0 top-[calc(max(env(safe-area-inset-top),0.75rem)+3.3rem)] bottom-0 z-20 overflow-hidden border-t border-border bg-card pb-[calc(max(env(safe-area-inset-bottom),0.75rem)+4.75rem)] lg:hidden"
          >
            <ThreadPane info={active} data={data} onBack={back} focusId={focusId} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
