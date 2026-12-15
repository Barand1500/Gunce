"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, RotateCcw, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Sheet } from "@/components/ui/sheet";
import { useFocusActions, useTick } from "@/features/focus/components";
import { useFocus } from "@/features/focus/store";
import { useMergedSchedule } from "@/features/schedule/store";
import { startTour } from "@/features/tour/store";
import { Mascot, type Mood } from "@/features/tour/mascot";
import { useIsDesktop } from "@/hooks/use-media";
import { cn } from "@/lib/utils";
import { useNotifications } from "@/stores/notifications";
import { useMergedTasks } from "@/stores/workspace";
import { answer, greeting, hasNews, SUGGESTIONS, type GuniAction, type GuniContext } from "./brain";
import { useGuni, type GuniMessage } from "./store";

/* ─── Bağlam: Güni'nin baktığı veri ─────────────────────────────────────── */

function useGuniContext() {
  const shell = useShell();
  const tasks = useMergedTasks(shell.dayClose.tasks);
  const schedule = useMergedSchedule(shell.dayClose.schedule, shell.now);
  const { items: notifications } = useNotifications(shell.notifications);
  const others = useFocus((s) => s.others);
  return useCallback(
    (): GuniContext => ({
      now: Date.now(),
      viewer: shell.viewer,
      users: shell.users,
      tasks,
      schedule,
      missingToday: shell.missingToday,
      notifications,
      presence: shell.presence,
      focusOthers: Object.keys(others),
      viewOnly: !!shell.impersonator,
      modules: shell.modules,
    }),
    [shell, tasks, schedule, notifications, others],
  );
}

/* ─── Başlıktaki Güni düğmesi ───────────────────────────────────────────── */

/** Ara sıra el sallar / göz kırpar; söyleyecek bir şeyi varsa küçük bir nokta. */
export function GuniButton({ className, mobile = false }: { className?: string; mobile?: boolean }) {
  const open = useGuni((s) => s.open);
  const seen = useGuni((s) => s.seen);
  const setOpen = useGuni((s) => s.setOpen);
  const desktop = useIsDesktop();
  // Düğme hem masaüstü hem mobil başlıkta durur; paneli yalnızca o an görünen açar
  const owns = mobile !== desktop;
  const ctx = useGuniContext();
  const tick = useTick(30_000);
  const news = tick != null && !seen && hasNews(ctx());
  const ref = useRef<HTMLDivElement>(null);
  const idle = useIdleMood();

  // Masaüstü: dışarı tıklayınca / Esc ile kapanır
  useEffect(() => {
    if (!open || !desktop || !owns) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t?.isConnected || t.closest("[data-guni-root]")) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, desktop, owns, setOpen]);

  return (
    <div ref={ref} data-guni-root="" className={cn("relative", className)}>
      <motion.button
        onClick={() => setOpen(!open)}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        aria-label="Güni ile konuş"
        aria-expanded={open}
        title="Güni'ye sor"
        data-tour="guni"
        className={cn(
          "relative grid size-10 place-items-center rounded-full border bg-glass backdrop-blur-md transition-colors",
          open ? "border-primary/40 bg-card" : "border-border hover:bg-card",
        )}
      >
        <Mascot mood={open ? "happy" : idle} size={30} still className="translate-y-[1px]" />
        <AnimatePresence>
          {news && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute -top-0.5 -right-0.5 grid size-3 place-items-center rounded-full bg-primary ring-2 ring-background"
            >
              <span className="absolute inset-0 animate-ping rounded-full bg-primary/60" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      {!owns ? null : desktop ? (
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97, transition: { duration: 0.14 } }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="absolute top-12 right-0 z-50 flex h-[min(78vh,600px)] w-[390px] origin-top-right flex-col overflow-hidden rounded-[22px] border border-border bg-popover shadow-[0_30px_70px_-20px_rgb(var(--shadow-color)/0.45)]"
            >
              <Chat onClose={() => setOpen(false)} />
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        <Sheet open={open} onClose={() => setOpen(false)}>
          <div className="flex h-[72dvh] flex-col">
            <Chat onClose={() => setOpen(false)} mobile />
          </div>
        </Sheet>
      )}
    </div>
  );
}

/** Boşta: çoğunlukla gülümser, ara sıra el sallar ya da göz kırpar */
function useIdleMood(): Mood {
  const [mood, setMood] = useState<Mood>("happy");
  useEffect(() => {
    const seq: Mood[] = ["wave", "happy", "wink", "happy", "think", "happy"];
    let i = 0;
    let back: ReturnType<typeof setTimeout>;
    const id = setInterval(() => {
      setMood(seq[i++ % seq.length]);
      back = setTimeout(() => setMood("happy"), 2600);
    }, 11_000);
    return () => {
      clearInterval(id);
      clearTimeout(back);
    };
  }, []);
  return mood;
}

/* ─── Sohbet paneli ─────────────────────────────────────────────────────── */

function Chat({ onClose, mobile }: { onClose: () => void; mobile?: boolean }) {
  const messages = useGuni((s) => s.messages);
  const typing = useGuni((s) => s.typing);
  const push = useGuni((s) => s.push);
  const setTyping = useGuni((s) => s.setTyping);
  const clear = useGuni((s) => s.clear);
  const ctx = useGuniContext();
  const router = useRouter();
  const { start } = useFocusActions();
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // İlk açılışta selam
  useEffect(() => {
    if (useGuni.getState().messages.length === 0) push({ from: "guni", ...greeting(ctx()) });
  }, [ctx, push]);

  // Masaüstünde yazma alanına odaklan
  useEffect(() => {
    if (!mobile) input.current?.focus();
  }, [mobile]);

  const scrollDown = useCallback(() => {
    requestAnimationFrame(() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" }));
  }, []);
  useEffect(scrollDown, [messages.length, typing, scrollDown]);

  const ask = async (q: string) => {
    const t = q.trim();
    if (!t || useGuni.getState().typing) return;
    push({ from: "me", text: t, typed: true });
    setText("");
    setTyping(true);
    // "Düşünüyor" süresi: kısa sorulara kısa
    const [reply] = await Promise.all([
      answer(t, ctx()),
      new Promise((r) => setTimeout(r, 650 + Math.min(900, t.length * 18))),
    ]);
    setTyping(false);
    push({ from: "guni", ...reply });
  };

  const run = (a: GuniAction) => {
    if ("href" in a) {
      router.push(a.href);
      onClose();
    } else if ("run" in a) {
      onClose();
      if (a.run === "tour") startTour();
      else start(25);
    } else void ask(a.ask);
  };

  const last = [...messages].reverse().find((m) => m.from === "guni");
  const headMood: Mood = typing ? "think" : last && !last.typed ? "talk" : (last?.mood ?? "happy");
  const showChips = !typing && messages.filter((m) => m.from === "me").length === 0;

  return (
    <>
      {/* Başlık */}
      <div
        className={cn(
          "flex shrink-0 items-center gap-3 border-b border-border/70 px-4 pb-3",
          mobile ? "pt-0" : "pt-3.5",
        )}
      >
        <span className="relative grid size-12 place-items-center rounded-2xl bg-muted/60">
          <Mascot mood={headMood} size={40} />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="font-display text-base font-semibold">Güni</p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className={cn("size-1.5 rounded-full", typing ? "animate-pulse bg-warning" : "bg-success")} />
            {typing ? "düşünüyor…" : "asistanın · deneme sürümü"}
          </p>
        </div>
        {messages.length > 1 && (
          <button
            onClick={() => {
              clear();
              push({ from: "guni", ...greeting(ctx()) });
            }}
            title="Sohbeti temizle"
            aria-label="Sohbeti temizle"
            className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
          </button>
        )}
        {!mobile && (
          <button
            onClick={onClose}
            aria-label="Kapat"
            className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Mesajlar */}
      <div ref={scroller} className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-4 py-4">
        {messages.map((m) => (
          <Bubble key={m.id} m={m} onAction={run} onTyped={scrollDown} />
        ))}
        <AnimatePresence>
          {typing && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              className="flex items-end gap-2"
            >
              <Mascot mood="think" size={26} still />
              <span className="flex gap-1 rounded-2xl rounded-bl-md bg-muted px-3.5 py-3">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="size-1.5 rounded-full bg-muted-foreground"
                    animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
                  />
                ))}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Öneriler + yazma alanı */}
      <div className="shrink-0 border-t border-border/70 px-3 pt-2.5 pb-3">
        <AnimatePresence initial={false}>
          {showChips && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-2 flex flex-wrap gap-1.5"
            >
              {[...SUGGESTIONS, "Turu başlat"].map((s, i) => (
                <motion.button
                  key={s}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.04 }}
                  onClick={() => (s === "Turu başlat" ? run({ label: s, run: "tour" }) : void ask(s))}
                  className="rounded-full border border-border bg-card px-3 py-1.5 text-xs text-foreground/80 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground"
                >
                  {s}
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(text);
          }}
          className="flex items-center gap-2 rounded-full border border-border bg-background/70 py-1 pr-1 pl-4 focus-within:border-primary/50"
        >
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Güni'ye bir şey sor…"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            disabled={!text.trim() || typing}
            aria-label="Gönder"
            className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-30"
          >
            <ArrowUp className="size-4" />
          </button>
        </form>
      </div>
    </>
  );
}

/* ─── Baloncuk (Güni'ninkiler daktiloyla yazılır) ───────────────────────── */

function Bubble({ m, onAction, onTyped }: { m: GuniMessage; onAction: (a: GuniAction) => void; onTyped: () => void }) {
  const markTyped = useGuni((s) => s.markTyped);
  const shown = useTypewriter(m.text, !!m.typed, () => {
    markTyped(m.id);
    onTyped();
  });
  const done = m.typed || shown.length >= m.text.length;

  if (m.from === "me") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="flex justify-end"
      >
        <p className="max-w-[80%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-sm whitespace-pre-line text-primary-foreground">
          {m.text}
        </p>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex items-end gap-2">
      <Mascot mood={done ? (m.mood ?? "happy") : "talk"} size={26} still />
      <div className="max-w-[85%] min-w-0">
        <p
          onClick={() => !done && markTyped(m.id)}
          className="rounded-2xl rounded-bl-md bg-muted px-3.5 py-2 text-sm leading-relaxed whitespace-pre-line"
        >
          {m.typed ? m.text : shown}
          {!done && (
            <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-pulse bg-foreground/60" />
          )}
        </p>
        <AnimatePresence>
          {done && m.actions && m.actions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-1.5 flex flex-wrap gap-1.5"
            >
              {m.actions.map((a) => (
                <button
                  key={a.label}
                  onClick={() => onAction(a)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                    "ask" in a
                      ? "border border-border bg-card text-foreground/80 hover:border-primary/40"
                      : "bg-primary/12 text-primary hover:bg-primary/20",
                  )}
                >
                  {a.label}
                  {"href" in a && " →"}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

/** Harf harf yazar; `skip` ise hemen tamamını verir. */
function useTypewriter(text: string, skip: boolean, onDone: () => void) {
  const [n, setN] = useState(skip ? text.length : 0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (skip) return;
    let i = 0;
    const id = setInterval(() => {
      i += text.length > 160 ? 3 : 2;
      setN(i);
      if (i >= text.length) {
        clearInterval(id);
        done.current();
      }
    }, 22);
    return () => clearInterval(id);
  }, [text, skip]);
  return text.slice(0, n);
}
