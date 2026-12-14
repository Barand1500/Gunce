"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useIsDesktop } from "@/hooks/use-media";
import type { ChatData } from "@/server/repo";
import { useThreads } from "../model";
import { ThreadList } from "./thread-list";
import { ThreadPane } from "./thread-pane";

/**
 * Sohbet: masaüstünde iki bölmeli (liste + konuşma), mobilde liste → tam ekran konuşma.
 * Açık konuşma adres çubuğunda tutulur: /sohbet?k=dm-u-elif
 */
export function ChatView({ data }: { data: ChatData }) {
  const infos = useThreads(data);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const desktop = useIsDesktop();
  const k = params.get("k");
  const active = infos.find((i) => i.thread.id === k);
  // Masaüstünde seçim yoksa ilk (sabitlenmiş) konuşma gösterilir
  const desktopShown = active ?? infos[0];

  const select = (id: string) => router.replace(`${pathname}?k=${id}`, { scroll: false });
  const back = () => router.replace(pathname, { scroll: false });

  return (
    <div className="pt-1 lg:pt-0">
      <h1 className="mb-3 font-display text-3xl font-semibold tracking-tight lg:hidden">Sohbet</h1>

      <div className="-mx-4 overflow-hidden border-y border-border bg-card lg:mx-0 lg:flex lg:h-[calc(100dvh-6.5rem)] lg:rounded-2xl lg:border lg:shadow-soft">
        <aside className="lg:w-[340px] lg:shrink-0 lg:border-r lg:border-border">
          <ThreadList infos={infos} data={data} activeId={desktop ? desktopShown?.thread.id : active?.thread.id} onSelect={select} />
        </aside>
        <section className="hidden min-w-0 flex-1 lg:block">
          {desktop && desktopShown && <ThreadPane key={desktopShown.thread.id} info={desktopShown} data={data} />}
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
            className="fixed inset-x-0 top-[calc(max(env(safe-area-inset-top),0.75rem)+3.3rem)] bottom-0 z-20 overflow-hidden border-t pb-[calc(max(env(safe-area-inset-bottom),0.75rem)+4.75rem)] border-border bg-card lg:hidden"
          >
            <ThreadPane info={active} data={data} onBack={back} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
