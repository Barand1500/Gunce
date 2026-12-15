"use client";

import { AnimatePresence, motion } from "motion/react";
import { GuniEmpty } from "@/features/guni/empty";
import { Compass, CornerDownLeft, FolderKanban, Headphones, Moon, NotebookPen, PenLine, Search, User } from "lucide-react";
import { openQuickNote } from "@/features/desk/store";
import { startTour } from "@/features/tour/store";
import { useFocused, useFocusActions } from "@/features/focus/components";
import { FOCUS_OPTIONS } from "@/features/focus/store";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "@/components/brand/intro";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { pathOn } from "@/lib/modules";
import { NAV } from "./nav";
import { useShell } from "./shell-context";

type Cmd = {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
};

const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Ctrl+K komut paleti: sayfalara, projelere, kişilere ve eylemlere klavyeyle ulaşım. */
export function CommandPalette() {
  const mounted = useMounted();
  const router = useRouter();
  const { setTheme, resolvedTheme } = useTheme();
  const { projects, users, viewer, impersonator, modules } = useShell();
  const open = useWorkspace((s) => s.paletteOpen);
  const setOpen = useWorkspace((s) => s.setPalette);
  const setComposer = useWorkspace((s) => s.setComposer);
  const focused = useFocused();
  const focus = useFocusActions();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useWorkspace.getState().paletteOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  const close = () => {
    setOpen(false);
    setQ("");
    setIdx(0);
  };

  const commands = useMemo<Cmd[]>(() => {
    const go = (href: string) => () => router.push(href);
    return [
      {
        id: "write",
        group: "Eylemler",
        label: "Rapor yaz",
        hint: "Bugün ne yaptın?",
        icon: PenLine,
        run: () => setComposer(true),
      },
      ...(modules.masam && !impersonator
        ? [
            {
              id: "quick-note",
              group: "Eylemler",
              label: "Hızlı not",
              hint: "Masam'a küçük bir not · Alt+N",
              icon: NotebookPen,
              run: openQuickNote,
            },
          ]
        : []),
      {
        id: "tour",
        group: "Eylemler",
        label: "Rehberi başlat",
        hint: "Güni sana Günce'yi gezdirsin",
        icon: Compass,
        run: startTour,
      },
      {
        id: "theme",
        group: "Eylemler",
        label: resolvedTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç",
        icon: Moon,
        run: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
      },
      ...(!modules.odak
        ? []
        : focused
        ? [
            {
              id: "focus-stop",
              group: "Eylemler",
              label: "Odağı bitir",
              hint: "Bildirimler geri gelsin",
              icon: Headphones,
              run: focus.stop,
            },
          ]
        : FOCUS_OPTIONS.map((o) => ({
            id: `focus-${o.minutes ?? "inf"}`,
            group: "Eylemler",
            label: o.minutes == null ? "Odaklan · ben kapatana kadar" : `Odaklan · ${o.label}`,
            hint: "Odak modu, sessiz",
            icon: Headphones,
            run: () => focus.start(o.minutes),
          }))),
      // Sayfalar: rolün açabildiği ve şirkette açık olanlar (Hesabım gibi gizliler de aranabilir)
      ...NAV.filter(
        (n) =>
          (!n.roles || n.roles.includes(viewer.role)) && !(impersonator && n.personal) && pathOn(modules, n.href),
      ).map((n) => ({ id: n.href, group: "Sayfalar", label: n.label, icon: n.icon, run: go(n.href) })),
      ...projects.map((p) => ({
        id: p.id,
        group: "Projeler",
        label: p.name,
        icon: FolderKanban,
        run: go(`/projeler/${p.id}`),
      })),
      ...users.map((u) => ({
        id: u.id,
        group: "Kişiler",
        label: u.name,
        hint: u.title,
        icon: User,
        run: go(`/akis?kisi=${u.id}`),
      })),
    ];
  }, [projects, users, router, resolvedTheme, setTheme, setComposer, focused, focus, modules, viewer.role, impersonator]);

  const filtered = useMemo(() => {
    const n = norm(q.trim());
    return n ? commands.filter((c) => norm(c.label + " " + (c.hint ?? "")).includes(n)) : commands;
  }, [q, commands]);

  if (!mounted) return null;

  const groups = [...new Set(filtered.map((c) => c.group))];
  let flatIndex = -1;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]">
          <motion.div
            className="absolute inset-0 bg-foreground/25 backdrop-blur-[3px] dark:bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          />
          <motion.div
            role="dialog"
            aria-label="Komut paleti"
            className="shadow-soft relative w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-popover"
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.2, ease: ease.out }}
            onAnimationComplete={() => inputRef.current?.focus()}
          >
            <div className="flex items-center gap-3 border-b border-border px-4">
              <Search className="size-[18px] text-muted-foreground" />
              <input
                ref={inputRef}
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setIdx((i) => Math.min(i + 1, filtered.length - 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setIdx((i) => Math.max(i - 1, 0));
                  } else if (e.key === "Enter" && filtered[idx]) {
                    filtered[idx].run();
                    close();
                  } else if (e.key === "Escape") close();
                }}
                placeholder="Sayfa, proje, kişi ara…"
                className="h-14 flex-1 bg-transparent text-[0.95rem] outline-none placeholder:text-muted-foreground"
              />
              <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                Esc
              </kbd>
            </div>
            <div className="max-h-[50vh] overflow-y-auto p-2">
              {filtered.length === 0 && (
                <GuniEmpty
                  size="sm"
                  mood="search"
                  title="Bulamadım"
                  text="Başka bir kelimeyle dene; sayfa, kişi ya da komut adı yazabilirsin."
                />
              )}
              {groups.map((g) => (
                <div key={g} className="pb-1">
                  <p className="px-3 pt-2 pb-1 font-mono text-[10px] tracking-[0.2em] text-muted-foreground/80 uppercase">
                    {g}
                  </p>
                  {filtered
                    .filter((c) => c.group === g)
                    .map((c) => {
                      flatIndex++;
                      const i = flatIndex;
                      const active = i === idx;
                      return (
                        <button
                          key={c.id}
                          onMouseMove={() => setIdx(i)}
                          onClick={() => {
                            c.run();
                            close();
                          }}
                          className={cn(
                            "relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm",
                            active ? "text-foreground" : "text-muted-foreground",
                          )}
                        >
                          {active && (
                            <motion.span
                              layoutId="cmd-active"
                              className="absolute inset-0 rounded-xl bg-muted"
                              transition={{ type: "spring", stiffness: 500, damping: 40 }}
                            />
                          )}
                          <c.icon className={cn("relative size-4", active && "text-primary")} />
                          <span className="relative flex-1 font-medium">{c.label}</span>
                          {c.hint && <span className="relative truncate text-xs text-muted-foreground">{c.hint}</span>}
                          {active && <CornerDownLeft className="relative size-3.5 text-muted-foreground" />}
                        </button>
                      );
                    })}
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
