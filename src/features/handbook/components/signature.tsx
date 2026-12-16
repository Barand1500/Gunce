"use client";

import { Loader2, PenLine } from "lucide-react";
import { useMemo } from "react";
import { cn } from "@/lib/utils";

/**
 * Kişiye özgü "el yazısı" imza: addan türetilen, her seferinde aynı çıkan bir mürekkep çizgisi.
 * Yeni atılan imza CSS ile bir kez çekilir (stroke-dashoffset); sonra durağan kalır.
 */
function scribble(name: string) {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const rnd = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const base = 42;
  // Büyük harf: yükselip geri dönen eğik bir çizgi, sonra küçük harfler (iniş-çıkış), ara sıra uzun harf ya da kuyruk
  const pts: [number, number][] = [
    [10, base + 2],
    [24, 6],
    [20, base - 2],
    [30, base - 14],
  ];
  let x = 32;
  const letters = Math.min(10, Math.max(6, name.replace(/\s/g, "").length));
  const w = 150 / letters;
  for (let i = 0; i < letters; i++) {
    const r = rnd();
    const up = r > 0.82 ? 30 : r < 0.12 ? 7 : 10 + rnd() * 6;
    const down = rnd() > 0.88 ? base + 13 : base - rnd() * 2;
    pts.push([x + w * 0.45, base - up], [x + w * (0.9 + rnd() * 0.2), down]);
    x += w;
  }
  // Catmull-Rom → kübik Bézier: noktalardan yumuşakça geçen tek bir çizgi
  const f = (n: number) => n.toFixed(1);
  let d = `M ${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const [p1, p2] = [pts[i], pts[i + 1]];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C ${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  const end = Math.min(222, x + 8);
  const tail = `M ${f(end - 6)} ${base - 6} C ${f(end + 6)} ${base + 4} 150 ${base + 15} 34 ${base + 9}`;
  return { d, tail };
}

export function SignatureInk({ name, draw = false, className }: { name: string; draw?: boolean; className?: string }) {
  const { d, tail } = useMemo(() => scribble(name), [name]);
  const anim = (delay: number, dur: number): React.CSSProperties | undefined =>
    draw
      ? {
          strokeDasharray: 1,
          strokeDashoffset: 0,
          animation: `sign-draw ${dur}s cubic-bezier(.45,.05,.35,1) ${delay}s backwards`,
        }
      : undefined;
  return (
    <svg viewBox="0 0 230 64" className={cn("h-14 w-[13rem]", className)} role="img" aria-label={`${name} imzası`}>
      <path
        d={d}
        pathLength={1}
        fill="none"
        stroke="var(--sign-ink)"
        strokeWidth={2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={anim(0, 1.25)}
      />
      <path
        d={tail}
        pathLength={1}
        fill="none"
        stroke="var(--sign-ink)"
        strokeWidth={1.6}
        strokeLinecap="round"
        style={anim(1.15, 0.45)}
      />
    </svg>
  );
}

/** Gerekli sayfanın sonunda: imza alanı */
export function SignArea({
  name,
  signedAt,
  signedBefore,
  justSigned,
  busy,
  readOnly,
  onSign,
}: {
  name: string;
  signedAt?: string;
  signedBefore: boolean;
  justSigned: boolean;
  busy: boolean;
  readOnly: boolean;
  onSign: () => void;
}) {
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
  return (
    <section aria-label="Okudum imzası" className="mt-10 border-t border-dashed border-border pt-6">
      {signedAt ? (
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <p className="font-display text-base font-semibold tracking-tight">Okudum, anladım.</p>
            <p className="mt-0.5 text-xs text-muted-foreground" suppressHydrationWarning>
              {name} · {date(signedAt)}
            </p>
          </div>
          <div className="relative">
            <SignatureInk name={name} draw={justSigned} />
            <span aria-hidden className="absolute right-2 bottom-2.5 left-2 h-px bg-border" />
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="max-w-md">
            <p className="font-display text-base font-semibold tracking-tight">
              {signedBefore ? "Sayfa değişti, imzan yenilenmeli" : "Bu sayfayı okuduğunu imzala"}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {readOnly
                ? "Bakış modunda imza atılmaz."
                : signedBefore
                  ? "Önemli bir değişiklik oldu. Fosforlu yerlere bir göz at, sonra yeniden imzala."
                  : "Okunması gereken sayfalardan biri. Okuduysan imzan yeter."}
            </p>
          </div>
          {!readOnly && (
            <button
              type="button"
              onClick={onSign}
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-semibold text-background transition-transform active:scale-[0.97] disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <PenLine className="size-4" />}
              Okudum, imzala
            </button>
          )}
        </div>
      )}
    </section>
  );
}
