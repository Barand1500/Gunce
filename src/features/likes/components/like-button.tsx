"use client";

import { AnimatePresence, motion } from "motion/react";
import { Heart } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { RollingNumber } from "@/components/motion/rolling-number";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";
import type { User } from "@/server/types";
import { useWorkspace } from "@/stores/workspace";
import { toggleReportLike } from "../actions";

/**
 * Rapor beğenisi: kalp + sayı. Dokununca hemen döner (iyimser), sunucu doğrular.
 * Üzerine gelince (telefonda basılı tutunca) kimlerin beğendiği küçük bir balonda yazar.
 * Kendi raporunda düğme değil: sayı ve balon görünür, beğenilemez.
 */
export function LikeButton({
  reportId,
  likedBy: initial,
  authorId,
  viewerId,
  users,
}: {
  reportId: string;
  likedBy: string[];
  authorId: string;
  viewerId: string;
  users: Pick<User, "id" | "name">[];
}) {
  const toast = useWorkspace((s) => s.toast);
  const reduce = useReducedMotion();
  // Sunucudan gelen liste değişince (yenileme) yerel kopya ona döner
  const [state, setState] = useState({ from: initial, list: initial });
  const likedBy = state.from === initial ? state.list : initial;
  const [, start] = useTransition();
  const [pop, setPop] = useState(0);
  const [peek, setPeek] = useState(false);
  const press = useRef<number | null>(null);
  const longPressed = useRef(false);

  const own = authorId === viewerId;
  const liked = likedBy.includes(viewerId);
  const count = likedBy.length;

  const toggle = () => {
    if (own) return;
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    const prev = likedBy;
    const next = liked ? prev.filter((id) => id !== viewerId) : [...prev, viewerId];
    setState({ from: initial, list: next });
    if (!liked) setPop((n) => n + 1);
    start(async () => {
      const r = await toggleReportLike(reportId).catch(() => ({ ok: false as const, error: "Bağlantı koptu, tekrar dene" }));
      if (r.ok) setState({ from: initial, list: r.likedBy });
      else {
        setState({ from: initial, list: prev });
        toast(r.error, "info");
      }
    });
  };

  // Balondaki adlar: sen önce, en fazla 3 ad + kalanı
  const names = [...likedBy].sort((a, b) => Number(b === viewerId) - Number(a === viewerId));
  const shown = names.slice(0, 3).map((id) => (id === viewerId ? "Sen" : (users.find((u) => u.id === id)?.name.split(" ")[0] ?? "Biri")));
  const rest = names.length - shown.length;
  // "Sen, Elif ve Can" · "Sen, Elif, Can ve 2 kişi daha" (fiil yok: "sen" ile çekim karışmasın, kalp anlatır)
  const parts = rest > 0 ? [...shown, `${rest} kişi daha`] : shown;
  const who = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} ve ${parts[parts.length - 1]}` : (parts[0] ?? "");

  const label = own
    ? count
      ? `Raporun ${count} beğeni aldı`
      : "Raporun henüz beğeni almadı"
    : liked
      ? "Beğeniyi geri al"
      : "Beğen";

  return (
    <span
      className="relative inline-flex"
      onPointerEnter={(e) => e.pointerType === "mouse" && count > 0 && setPeek(true)}
      onPointerLeave={() => setPeek(false)}
    >
      <motion.button
        type="button"
        whileTap={own ? undefined : { scale: 0.9 }}
        onClick={toggle}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" || !count) return;
          press.current = window.setTimeout(() => {
            longPressed.current = true;
            setPeek(true);
            window.setTimeout(() => setPeek(false), 2200);
          }, 450);
        }}
        onPointerUp={() => press.current && window.clearTimeout(press.current)}
        onPointerCancel={() => press.current && window.clearTimeout(press.current)}
        onContextMenu={(e) => count > 0 && e.preventDefault()}
        aria-pressed={own ? undefined : liked}
        aria-label={`${label}${who ? ` · Beğenenler: ${who}` : ""}`}
        aria-disabled={own || undefined}
        className={cn(
          "relative flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors",
          own
            ? "cursor-default text-muted-foreground"
            : liked
              ? "bg-primary/12 text-primary"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <span className="relative grid place-items-center">
          <motion.span
            key={pop}
            initial={pop && !reduce ? { scale: 0.4 } : false}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 520, damping: 11 }}
            className="grid place-items-center"
          >
            <Heart className={cn("size-4", liked && "fill-current")} />
          </motion.span>
          {/* Beğenince bir kez yayılan halka */}
          <AnimatePresence>
            {pop > 0 && !reduce && (
              <motion.span
                key={`ring-${pop}`}
                aria-hidden
                initial={{ scale: 0.5, opacity: 0.7 }}
                animate={{ scale: 2.1, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.55, ease: "easeOut" }}
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-primary"
              />
            )}
          </AnimatePresence>
        </span>
        {count > 0 && <RollingNumber value={count} className="text-xs" />}
      </motion.button>

      <AnimatePresence>
        {peek && count > 0 && (
          <motion.span
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 whitespace-nowrap"
            aria-hidden
          >
            <span className="block rounded-lg bg-foreground px-2.5 py-1.5 text-[11px] leading-tight text-background shadow-lg">
              <Heart className="mr-1 inline size-3 -translate-y-px fill-current opacity-80" />
              {who}
            </span>
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
