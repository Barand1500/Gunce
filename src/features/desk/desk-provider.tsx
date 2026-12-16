"use client";

import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Lock, NotebookPen, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "@/components/brand/intro";
import { useShell } from "@/components/shell/shell-context";
import { useWorkspace } from "@/stores/workspace";
import { hhmmOf, keyOf } from "./parse";
import { bindDesk, useDesk, useDeskUi } from "./store";

/**
 * Masam'ın kabuktaki parçaları:
 *  • masayı oturumdaki kişiye bağlar (kişi değişince başka masa yüklenir)
 *  • saati gelen yapılacakları hatırlatır (uygulama açıkken)
 *  • her yerden hızlı not: Alt+N (Ctrl+Shift+N tarayıcıda gizli pencere açtığı için yedek)
 */
export function DeskProvider() {
  const { viewer, impersonator } = useShell();
  // Bakış modunda (patron başkasının gözünden bakarken) o kişinin masası hiç yüklenmez
  const viewing = !!impersonator;
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const setPad = useDeskUi((s) => s.setPad);

  useEffect(() => {
    if (!viewing) bindDesk(viewer.id);
  }, [viewer.id, viewing]);

  // Saati gelen işler: yarım dakikada bir bakılır
  useEffect(() => {
    const check = () => {
      const st = useDesk.getState();
      if (!st.ready) return;
      const now = Date.now();
      const today = keyOf(now);
      const hm = hhmmOf(now);
      for (const t of st.todos) {
        if (t.doneAt || t.remindedAt || !t.time || t.due !== today || t.time > hm) continue;
        st.updateTodo(t.id, { remindedAt: new Date(now).toISOString() });
        toast(`⏰ ${t.title}`, "info", { label: "Masam", run: () => router.push("/masam") });
      }
    };
    const first = setTimeout(check, 1500);
    const id = setInterval(check, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [router, toast]);

  // Kısayol
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = e.code === "KeyN" || e.key.toLowerCase() === "n";
      if (!n) return;
      if ((e.altKey && !e.ctrlKey && !e.metaKey) || ((e.ctrlKey || e.metaKey) && e.shiftKey)) {
        e.preventDefault();
        if (viewing) return toast("Bakış modunda Masam kapalı: notlar kişiye özel.", "info");
        setPad(!useDeskUi.getState().padOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setPad, viewing, toast]);

  return viewing ? null : <QuickPad />;
}

/** Her yerden açılan küçük not kâğıdı: Enter kaydeder, Esc kapatır */
function QuickPad() {
  const mounted = useMounted();
  const open = useDeskUi((s) => s.padOpen);
  const setPad = useDeskUi((s) => s.setPad);
  const addNote = useDesk((s) => s.addNote);
  const toast = useWorkspace((s) => s.toast);
  const router = useRouter();
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [text, setText] = useState("");
  const [flight, setFlight] = useState<{ from: DOMRect; to: { x: number; y: number } } | null>(null);
  const paper = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) requestAnimationFrame(() => input.current?.focus());
  }, [open]);

  const close = () => {
    setPad(false);
    setText("");
  };

  const save = () => {
    const t = text.trim();
    if (!t) return close();
    addNote(t);
    const from = paper.current?.getBoundingClientRect();
    // Kâğıt, görünen "Masam" bağlantısına (kenar menü ya da alt menü) uçar
    const target = [...document.querySelectorAll<HTMLElement>('a[href="/masam"]')]
      .map((el) => el.getBoundingClientRect())
      .find((r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight);
    if (from && !reduce) {
      setFlight({
        from,
        to: target
          ? { x: target.left + Math.min(28, target.width / 2), y: target.top + target.height / 2 }
          : { x: from.left + from.width / 2, y: -40 },
      });
    }
    close();
    if (pathname !== "/masam") {
      toast("Not Masam'a bırakıldı", "success", { label: "Gör", run: () => router.push("/masam") });
    }
  };

  if (!mounted) return null;
  return createPortal(
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={paper}
            role="dialog"
            aria-label="Hızlı not"
            initial={{ opacity: 0, y: 24, rotate: -2, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, rotate: -0.6, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            className="shadow-soft fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] z-[70] w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-border bg-card p-3 lg:right-6 lg:bottom-6"
          >
            <div className="flex items-center gap-2 px-1 pb-2">
              <NotebookPen className="size-4 text-primary" />
              <p className="font-display text-sm font-semibold tracking-tight">Hızlı not</p>
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <Lock className="size-3" /> yalnızca sen
              </span>
              <button
                type="button"
                onClick={close}
                aria-label="Kapat"
                className="ml-auto grid size-7 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <textarea
              ref={input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  close();
                } else if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  save();
                }
              }}
              rows={3}
              placeholder="Aklına geleni yaz… #etiket de olur"
              className="w-full resize-none rounded-xl border border-input bg-background/60 px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]"
            />
            <p className="mt-1.5 px-1 text-[11px] text-muted-foreground">
              <Kbd>Enter</Kbd> kaydet · <Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> yeni satır · <Kbd>Esc</Kbd> kapat
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kaydedilen not: küçük bir kâğıt olup Masam'a uçar */}
      <AnimatePresence>
        {flight && (
          <motion.div
            key="flight"
            aria-hidden
            className="pointer-events-none fixed z-[90] rounded-md border border-border bg-card shadow-soft"
            style={{ left: 0, top: 0 }}
            initial={{
              x: flight.from.left,
              y: flight.from.top,
              width: flight.from.width,
              height: flight.from.height,
              rotate: -0.6,
              opacity: 1,
            }}
            animate={{
              x: [flight.from.left, flight.from.left + flight.from.width / 2 - 18, flight.to.x - 9],
              y: [flight.from.top, flight.from.top - 30, flight.to.y - 9],
              width: [flight.from.width, 36, 18],
              height: [flight.from.height, 36, 18],
              rotate: [-0.6, 8, -12],
              opacity: [1, 1, 0],
            }}
            transition={{ duration: 0.85, times: [0, 0.35, 1], ease: [0.4, 0, 0.2, 1] }}
            onAnimationComplete={() => setFlight(null)}
          >
            <span className="absolute inset-x-[22%] top-[30%] h-px bg-border" />
            <span className="absolute inset-x-[22%] top-[50%] h-px bg-border" />
            <span className="absolute inset-x-[22%] top-[70%] right-[40%] h-px bg-border" />
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body,
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-border bg-muted px-1 py-px font-sans text-[10px] text-foreground">{children}</kbd>
  );
}
