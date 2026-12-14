"use client";

import { AnimatePresence, motion } from "motion/react";
import { ImagePlus, MessageSquareQuote, SendHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { EMOJIS, QUICK_REPLIES } from "../store";

export type Draft = { body: string; image?: { url: string; name: string; size: number } };

/** Mesaj yazma alanı: kendiliğinden uzayan metin, emoji, hazır yanıtlar, görsel ekleme. */
export function Composer({ onSend, placeholder }: { onSend: (d: Draft) => void; placeholder: string }) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<Draft["image"]>();
  const [quickOpen, setQuickOpen] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const quickRef = useRef<HTMLDivElement>(null);
  const ready = text.trim().length > 0 || !!image;

  // Metne göre yükseklik (en fazla ~6 satır)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 148)}px`;
  }, [text]);

  useEffect(() => {
    if (!quickOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!quickRef.current?.contains(e.target as Node)) setQuickOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [quickOpen]);

  const send = (body = text) => {
    if (!body.trim() && !image) return;
    onSend({ body: body.trim(), image });
    setText("");
    setImage(undefined);
    ref.current?.focus();
  };

  return (
    <div className="shrink-0 border-t border-border bg-card/80 px-3 pt-2 pb-3 backdrop-blur-md lg:px-4">
      {/* Emoji kısayolları */}
      <div className="mb-2 flex items-center gap-1 overflow-x-auto">
        {EMOJIS.map((e) => (
          <motion.button
            key={e}
            type="button"
            whileHover={{ y: -2, scale: 1.12 }}
            whileTap={{ scale: 0.85 }}
            onClick={() => send(e)}
            className="grid size-8 shrink-0 place-items-center rounded-full text-lg transition-colors hover:bg-muted"
            aria-label={`${e} gönder`}
          >
            {e}
          </motion.button>
        ))}
        <div ref={quickRef} className="relative ml-auto shrink-0">
          <button
            type="button"
            onClick={() => setQuickOpen((v) => !v)}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
              quickOpen && "border-primary/40 bg-primary/10 text-foreground",
            )}
          >
            <MessageSquareQuote className="size-3.5" />
            Hazır yanıtlar
          </button>
          <AnimatePresence>
            {quickOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ type: "spring", stiffness: 480, damping: 34 }}
                className="absolute right-0 bottom-full z-30 mb-2 w-64 origin-bottom-right rounded-2xl border border-border bg-popover p-1.5 shadow-soft"
              >
                {QUICK_REPLIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      setQuickOpen(false);
                      send(q);
                    }}
                    className="block w-full rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-muted"
                  >
                    {q}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Eklenen görsel */}
      <AnimatePresence>
        {image && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="relative mb-2 inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt={image.name} className="h-20 rounded-xl border border-border object-cover" />
              <button
                type="button"
                onClick={() => setImage(undefined)}
                aria-label="Görseli kaldır"
                className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-foreground text-background shadow-soft"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Görsel ekle"
          className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ImagePlus className="size-5" />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setImage({ url: URL.createObjectURL(f), name: f.name, size: f.size });
            e.target.value = "";
          }}
        />
        <textarea
          ref={ref}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={placeholder}
          className="max-h-[148px] min-h-11 flex-1 resize-none rounded-[1.4rem] border border-border bg-background px-4 py-2.5 text-sm leading-6 outline-none placeholder:text-muted-foreground focus:border-primary/50 focus-visible:outline-none"
        />
        <motion.button
          type="button"
          onClick={() => send()}
          disabled={!ready}
          aria-label="Gönder"
          animate={{ rotate: ready ? 0 : -45, scale: ready ? 1 : 0.9 }}
          whileTap={ready ? { scale: 0.85 } : undefined}
          transition={{ type: "spring", stiffness: 420, damping: 22 }}
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-full transition-[background,color,box-shadow] duration-300",
            ready ? "text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)]" : "bg-muted text-muted-foreground",
          )}
          style={ready ? { background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" } : undefined}
        >
          <SendHorizontal className="size-[18px]" />
        </motion.button>
      </div>
      <p className="mt-1.5 hidden pl-14 text-[11px] text-muted-foreground lg:block">Enter gönderir · Shift+Enter yeni satır</p>
    </div>
  );
}
