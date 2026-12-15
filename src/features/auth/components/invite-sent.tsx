"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { INVITE_DAYS } from "../invite";
import { Envelope } from "./envelope";

/**
 * "Davet gönderildi" anı (Ekip → kişi ekle). Zarf düşer, mühür basılır, zarf yola çıkar;
 * ardından link kopyalanabilir ya da WhatsApp'tan gönderilebilir (e-posta ayarlı olmasa da olur).
 */
export function InviteSent({
  name,
  url,
  onClose,
}: {
  name: string;
  url: string;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<"stamp" | "fly" | "done">("stamp");
  const [copied, setCopied] = useState(false);
  const first = name.split(" ")[0];

  useEffect(() => {
    const a = setTimeout(() => setPhase("fly"), 1150);
    const b = setTimeout(() => setPhase("done"), 1750);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const message = `Merhaba ${first}! Seni Günce’ye davet ettim. Bu linkten kendi şifreni belirleyip katılabilirsin (${INVITE_DAYS} gün geçerli): ${url}`;

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal
      aria-label="Davet gönderildi"
    >
      <button aria-label="Kapat" className="absolute inset-0 bg-foreground/25 backdrop-blur-[3px]" onClick={onClose} />

      <motion.div
        className="relative w-full max-w-[25rem] rounded-[1.75rem] bg-background px-6 pt-5 pb-6 text-center shadow-[0_40px_80px_-30px_rgb(var(--shadow-color)/0.5)] sm:px-8"
        initial={{ y: 30, scale: 0.96 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
      >
        {/* Zarf sahnesi */}
        <div className="relative mx-auto h-40">
          <AnimatePresence>
            {phase !== "done" && (
              <motion.div
                key="env"
                className="absolute top-3 left-1/2 w-52 -translate-x-1/2"
                initial={{ y: -120, rotate: -14, opacity: 0 }}
                animate={
                  phase === "stamp"
                    ? { y: 0, rotate: -3, opacity: 1 }
                    : { x: 220, y: -170, rotate: 22, scale: 0.4, opacity: 0 }
                }
                exit={{ opacity: 0 }}
                transition={
                  phase === "stamp"
                    ? { type: "spring", stiffness: 160, damping: 13 }
                    : { duration: 0.6, ease: [0.55, 0, 1, 0.45] }
                }
              >
                {/* Mühür basılırken küçük bir sarsıntı */}
                <motion.div
                  animate={{ scale: [1, 1, 0.97, 1.01, 1] }}
                  transition={{ duration: 0.5, delay: 0.55, times: [0, 0.4, 0.6, 0.8, 1] }}
                >
                  <Envelope stamp={0.45} />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {phase !== "stamp" && (
              <motion.svg
                key="trail"
                viewBox="0 0 200 120"
                className="pointer-events-none absolute inset-0 size-full text-primary/40"
                aria-hidden
                initial={{ opacity: 1 }}
                animate={{ opacity: phase === "done" ? 0 : 1 }}
                transition={{ delay: phase === "done" ? 0.15 : 0 }}
              >
                <motion.path
                  d="M60 90 C90 80 110 70 125 52 S160 20 190 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeDasharray="3 6"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.6 }}
                />
              </motion.svg>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {phase === "done" && (
              <motion.span
                key="ok"
                className="absolute top-1/2 left-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-success text-white"
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 15 }}
              >
                <Check className="size-8" strokeWidth={3} />
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* Zarf yola çıkınca kart aşağı doğru açılır */}
        <motion.div
          className="overflow-hidden"
          initial={{ height: 0, opacity: 0 }}
          animate={phase === "done" ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }}
          transition={{ height: { duration: 0.45, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.35, delay: 0.1 } }}
        >
          <h2 className="font-display text-2xl font-semibold tracking-tight">Davet yola çıktı</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {first} linke tıklayınca kendi şifresini belirleyip ekibe katılacak. Link {INVITE_DAYS} gün geçerli.
          </p>

          <div className="mt-5 flex items-center gap-1 rounded-full border border-border bg-muted/50 py-1 pr-1 pl-4">
            <span className="min-w-0 flex-1 truncate text-left font-mono text-xs text-muted-foreground" title={url}>
              {url.replace(/^https?:\/\//, "")}
            </span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(url);
                setCopied(true);
              }}
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
                copied ? "bg-success/15 text-success" : "bg-card text-foreground hover:bg-background",
              )}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Kopyalandı" : "Kopyala"}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card/60 text-sm font-medium transition-colors hover:bg-muted"
            >
              <MessageCircle className="size-4" />
              <span className="sm:hidden">WhatsApp</span>
              <span className="hidden sm:inline">WhatsApp’ta gönder</span>
            </a>
            <Button onClick={onClose} autoFocus>
              Tamam
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            E-posta da kuyruğa eklendi. Posta ayarlı değilse linki kendin gönderebilirsin.
          </p>
        </motion.div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
