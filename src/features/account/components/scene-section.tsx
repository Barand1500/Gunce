"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Mountain } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Scene, SCENES, setScene, useScene, type SceneId } from "@/components/motion/scenes";
import { Panel, useSaveInk } from "@/features/settings/components/parts";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";

const noop = () => () => {};

const sunsetBg = {
  background: "linear-gradient(155deg, var(--sunset-4) 0%, var(--sunset-2) 52%, var(--sunset-1) 100%)",
};

/**
 * Manzaran: giriş, karşılama ve kilit ekranındaki şehir. Kişiye özel, yalnızca bu tarayıcıda saklanır.
 * 2×2 satır: her şehir ince bir panorama şeridi (ufuk çizgisi) + adı. Seçilen şeridin sahnesi baştan doğar.
 */
export function SceneSection() {
  const current = useScene();
  // Seçim yalnızca tarayıcıda okunur: ilk çizimde varsayılanı gösterip sonra değiştirmesin
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const toast = useWorkspace((s) => s.toast);
  const mark = useSaveInk((s) => s.mark);
  // Seçilince o şeridin sahnesi baştan oynasın
  const [replay, setReplay] = useState(0);

  const pick = (id: SceneId) => {
    if (id === current) return;
    setScene(id);
    setReplay((n) => n + 1);
    mark();
    const s = SCENES.find((x) => x.id === id)!;
    toast(`Giriş ekranın artık ${s.name} 🌅`);
  };

  return (
    <Panel
      id="manzara"
      icon={Mountain}
      title="Manzaran"
      note="Giriş ve kilit ekranında seni bu şehir karşılar. Yalnızca bu tarayıcıda saklanır."
      bodyClassName="pb-4"
    >
      <ul className="mt-1 grid gap-1.5 sm:grid-cols-2 sm:gap-x-4" role="radiogroup" aria-label="Manzara">
        {SCENES.map((s, i) => {
          const on = mounted && s.id === current;
          return (
            <li key={s.id}>
              <motion.button
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`${s.name}: ${s.line}`}
                onClick={() => pick(s.id)}
                whileTap={{ scale: 0.98 }}
                className={cn(
                  "group flex w-full items-center gap-3.5 rounded-2xl p-1.5 pr-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  on ? "bg-primary/8" : "hover:bg-muted/60",
                )}
              >
                {/* Panorama şeridi: sahnenin ufuk çizgisi */}
                <span
                  className={cn(
                    "grain relative isolate block h-16 w-36 shrink-0 overflow-hidden rounded-xl transition-shadow duration-300 sm:w-44",
                    on
                      ? "shadow-[0_10px_24px_-12px_var(--sunset-2)] ring-2 ring-primary ring-offset-2 ring-offset-card"
                      : "ring-1 ring-black/5 group-hover:shadow-[0_8px_20px_-12px_var(--sunset-2)]",
                  )}
                  style={sunsetBg}
                >
                  {mounted && (
                    <Scene
                      key={on ? `on-${replay}` : "off"}
                      id={s.id}
                      compact
                      delay={on ? 0 : 0.1 + i * 0.08}
                      className="absolute inset-0 h-full w-full origin-bottom transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                    />
                  )}
                  <AnimatePresence>
                    {on && (
                      <motion.span
                        initial={{ scale: 0, rotate: -30 }}
                        animate={{ scale: 1, rotate: 0 }}
                        exit={{ scale: 0 }}
                        transition={{ type: "spring", stiffness: 500, damping: 22 }}
                        className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-card text-primary shadow-soft"
                      >
                        <Check className="size-3" strokeWidth={3} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>

                <span className="min-w-0 flex-1">
                  <span className={cn("block font-display text-[0.98rem] font-semibold tracking-tight", on && "text-primary")}>
                    {s.name}
                  </span>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={on ? "on" : "off"}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className={cn("block truncate text-xs", on ? "font-serif text-sm italic text-foreground/80" : "text-muted-foreground")}
                    >
                      {on ? "Her gün, bir iz." : s.line}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </motion.button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
