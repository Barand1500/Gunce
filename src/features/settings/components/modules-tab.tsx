"use client";

import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Blocks, CornerDownRight } from "lucide-react";
import { startTransition, useOptimistic } from "react";
import { GunceMark } from "@/components/brand/gunce-logo";
import { MODULE_GROUPS, MODULES, moduleMeta } from "@/components/shell/modules-meta";
import { NAV, NAV_GROUPS } from "@/components/shell/nav";
import { useShell } from "@/components/shell/shell-context";
import { Switch } from "@/components/ui/switch";
import { type ModuleId, type ModuleState, MODULE_IDS, moduleOfPath } from "@/lib/modules";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { saveModules } from "../actions";
import { Panel, useSaveInk } from "./parts";

/**
 * Ayarlar › Modüller (yalnızca patron): şirketine göre Günce'yi sadeleştir.
 * Durum sunucuda, şirket geneli tutulur; kapanan bölüm herkesin menüsünden kalkar.
 * Yanda ekibin göreceği menünün küçük bir kopyası: kapattığın satır oradan süzülerek çıkar.
 */

export function ModulesTab() {
  const { modules } = useShell();
  const toast = useWorkspace((s) => s.toast);
  const mark = useSaveInk((s) => s.mark);
  // Anahtar hemen döner; sunucu kaydedip kabuğu yeniden çizince gerçek değer yerine geçer
  const [view, setView] = useOptimistic(modules, (s: ModuleState, patch: Partial<ModuleState>) => ({ ...s, ...patch }));
  const on = MODULE_IDS.filter((id) => view[id]).length;

  const toggle = (id: ModuleId, value: boolean) => {
    const { label } = moduleMeta(id);
    startTransition(async () => {
      setView({ [id]: value });
      const res = await saveModules({ [id]: value });
      if (!res.ok) {
        toast(res.error, "info");
        return;
      }
      mark();
      if (!value) toast(`${label} kapandı`, "info", { label: "Geri al", run: () => toggle(id, true) });
    });
  };

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_248px]">
      <Panel
        id="moduller"
        icon={Blocks}
        title="Modüller"
        note="Şirketine göre Günce'yi sadeleştir. Kapattığın bölüm herkesin menüsünden kalkar; içindekiler silinmez, açınca kaldığı yerden devam eder."
        action={
          <span className="flex items-baseline gap-1 text-sm text-muted-foreground tabular-nums">
            <motion.span
              key={on}
              initial={{ y: -8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="font-display text-lg font-semibold text-foreground"
            >
              {on}
            </motion.span>
            / {MODULE_IDS.length} açık
          </span>
        }
      >
        {MODULE_GROUPS.map((g) => (
          <section key={g.id} aria-label={g.label} className="pt-3 first:pt-1">
            <h3 className="pb-1 text-xs font-medium text-muted-foreground">{g.label}</h3>
            {MODULES.filter((m) => m.group === g.id).map((m) => (
              <ModuleRow key={m.id} id={m.id} on={view[m.id]} onChange={(v) => toggle(m.id, v)} />
            ))}
          </section>
        ))}
      </Panel>

      <MiniMenu modules={view} />
    </div>
  );
}

function ModuleRow({ id, on, onChange }: { id: ModuleId; on: boolean; onChange: (v: boolean) => void }) {
  const m = moduleMeta(id);
  const Icon = m.icon;
  return (
    <div className="flex items-start gap-3.5 border-b border-border/70 py-3.5 last:border-b-0">
      <motion.span
        animate={{ opacity: on ? 1 : 0.5, scale: on ? 1 : 0.92 }}
        transition={{ type: "spring", stiffness: 380, damping: 24 }}
        className={cn(
          "mt-0.5 grid size-10 shrink-0 place-items-center rounded-full transition-colors duration-300",
          on ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-[18px]" />
      </motion.span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm font-medium transition-colors", !on && "text-muted-foreground")}>{m.label}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{m.line}</p>
        <AnimatePresence initial={false}>
          {!on && m.also && (
            <motion.p
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <span className="flex items-start gap-1.5 pt-1.5 text-xs leading-relaxed text-foreground/80">
                <CornerDownRight className="mt-px size-3.5 shrink-0 text-primary" />
                {m.also}
              </span>
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <Switch checked={on} onChange={onChange} label={m.label} className="mt-1.5" />
    </div>
  );
}

/** Kabukta yaşayan, menüde satırı olmayan modüller: küçük rozetler olarak gösterilir */
const SHELL_ONLY: ModuleId[] = ["guni", "odak", "tesekkur", "ozet"];

/**
 * Ekibin göreceği menünün küçük kopyası. Modül kapanınca satırı sola süzülüp kaybolur,
 * açılınca geri gelir ve kısa bir an vurgulanır.
 */
function MiniMenu({ modules }: { modules: ModuleState }) {
  const reduce = useReducedMotion();
  const items = NAV.filter((n) => !n.hidden && n.href !== "/ayarlar");
  const groups = NAV_GROUPS.filter((g) => g.label);
  const exit = reduce ? { opacity: 0 } : { opacity: 0, x: -18, height: 0, marginTop: 0, marginBottom: 0 };

  return (
    <aside aria-label="Ekibin menüsü (önizleme)" className="sticky top-24 hidden xl:block">
      <div className="rounded-[1.4rem] bg-card/70 p-3 shadow-soft ring-1 ring-border/70">
        <div className="flex items-center gap-2 px-2 pt-1 pb-3">
          <GunceMark size={20} />
          <span className="font-display text-sm font-semibold tracking-tight">Ekibin menüsü</span>
        </div>
        <LayoutGroup>
          {groups.map((g) => {
            const rows = items.filter((n) => n.group === g.id);
            const visible = rows.filter((n) => {
              const mod = moduleOfPath(n.href);
              return !mod || modules[mod];
            });
            return (
              <motion.div key={g.id} layout="position" className="pb-1.5">
                <p className="px-2 pt-1 pb-1 text-[10px] font-medium text-muted-foreground/80">{g.label}</p>
                <AnimatePresence initial={false}>
                  {visible.map((n) => {
                    const mod = moduleOfPath(n.href);
                    return (
                      <motion.div
                        key={n.href}
                        layout="position"
                        initial={reduce ? { opacity: 0 } : { opacity: 0, x: -18, height: 0 }}
                        animate={{ opacity: 1, x: 0, height: "auto" }}
                        exit={exit}
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        className="overflow-hidden"
                      >
                        <span
                          className={cn(
                            "relative flex h-7 items-center gap-2 rounded-lg px-2 text-xs text-foreground/80",
                            mod && "text-foreground",
                          )}
                        >
                          {mod && (
                            // Yeniden açılan satır kısa bir an parlar
                            <motion.span
                              aria-hidden
                              initial={{ opacity: 1 }}
                              animate={{ opacity: 0 }}
                              transition={{ duration: 1.4, delay: 0.25 }}
                              className="absolute inset-0 rounded-lg bg-primary/12"
                            />
                          )}
                          <n.icon className="relative size-3.5 shrink-0 text-muted-foreground" />
                          <span className="relative truncate">{n.label}</span>
                        </span>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </LayoutGroup>

        {/* Menü dışındaki küçük yardımcılar */}
        <div className="mt-1 border-t border-border/70 px-2 pt-3 pb-1">
          <p className="pb-2 text-[10px] font-medium text-muted-foreground/80">Her sayfada</p>
          <div className="flex min-h-7 flex-wrap gap-1.5">
            <AnimatePresence initial={false} mode="popLayout">
              {SHELL_ONLY.filter((id) => modules[id]).map((id) => {
                const m = moduleMeta(id);
                return (
                  <motion.span
                    key={id}
                    layout
                    title={m.label}
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{ type: "spring", stiffness: 460, damping: 26 }}
                    className="flex h-7 items-center gap-1.5 rounded-full bg-muted/80 px-2.5 text-[11px] text-foreground/80"
                  >
                    <m.icon className="size-3.5 text-muted-foreground" />
                    {m.label}
                  </motion.span>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </div>
      <p className="mt-3 px-2 text-xs leading-relaxed text-muted-foreground">
        Çalışanlar menüde yalnızca kendilerine açık olanları görür.
      </p>
    </aside>
  );
}
