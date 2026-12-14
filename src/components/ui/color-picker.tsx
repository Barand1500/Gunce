"use client";

import { Check, ChevronDown, Pipette } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Floating } from "./floating";

/** Önerilen palet — hepsi token (tema değişince uyum sağlar) */
export const PALETTE: { value: string; name: string }[] = [
  { value: "var(--chart-1)", name: "Kızıl" },
  { value: "var(--chart-2)", name: "Kum" },
  { value: "var(--chart-3)", name: "Petrol" },
  { value: "var(--chart-4)", name: "Yaprak" },
  { value: "var(--chart-5)", name: "Erik" },
  { value: "var(--proj-6)", name: "Mandalina" },
  { value: "var(--proj-7)", name: "Hardal" },
  { value: "var(--proj-8)", name: "Fıstık" },
  { value: "var(--proj-9)", name: "Zümrüt" },
  { value: "var(--proj-10)", name: "Gök" },
  { value: "var(--proj-11)", name: "Lavanta" },
  { value: "var(--proj-12)", name: "Gül" },
  { value: "var(--proj-13)", name: "Kiremit" },
  { value: "var(--proj-14)", name: "Ceviz" },
  { value: "var(--proj-15)", name: "Arduvaz" },
];

const HEX = /^#[0-9a-f]{6}$/i;
export const colorName = (v: string) => PALETTE.find((p) => p.value === v)?.name ?? v.toUpperCase();

/* ── HSV ↔ hex ── */
type Hsv = { h: number; s: number; v: number };
function hsvToHex({ h, s, v }: Hsv) {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return `#${[f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("")}`;
}
function hexToHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

/**
 * Renk seçici: seçili rengi gösteren düğme → önerilen palet + özel renk
 * (doygunluk/parlaklık alanı, ton kaydırıcısı, hex girişi).
 * value: "var(--proj-7)" gibi token ya da "#3a7bd5" gibi hex.
 */
export function ColorPicker({
  value,
  onChange,
  label = "Renk seç",
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${colorName(value)}`}
        className={cn(
          "flex h-11 w-full items-center gap-2.5 rounded-xl border bg-card/70 pr-3 pl-1.5 text-sm transition-[border-color,box-shadow] outline-none",
          open
            ? "border-primary shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]"
            : "border-input focus-visible:border-primary",
        )}
      >
        <span className="size-8 shrink-0 rounded-lg shadow-inner ring-1 ring-black/10" style={{ background: value }} />
        <span className="min-w-0 flex-1 truncate text-left font-medium">{colorName(value)}</span>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      <Floating anchor={trigger} open={open} onClose={close} label={label} width={296}>
        {open && <Panel value={value} onChange={onChange} onDone={close} />}
      </Floating>
    </>
  );
}

function Panel({ value, onChange, onDone }: { value: string; onChange: (v: string) => void; onDone: () => void }) {
  const [hsv, setHsv] = useState<Hsv>(() => (HEX.test(value) ? hexToHsv(value) : { h: 18, s: 0.65, v: 0.78 }));
  const [hexText, setHexText] = useState(HEX.test(value) ? value : hsvToHex(hsv));
  const [tab, setTab] = useState<"palette" | "custom">(HEX.test(value) ? "custom" : "palette");
  const area = useRef<HTMLDivElement>(null);

  const applyHsv = (n: Hsv) => {
    setHsv(n);
    const hex = hsvToHex(n);
    setHexText(hex);
    onChange(hex);
  };

  const pickArea = (e: React.PointerEvent) => {
    const r = area.current!.getBoundingClientRect();
    const s = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const v = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    applyHsv({ ...hsv, s, v });
  };

  return (
    <div>
      {/* Sekme: palet / özel */}
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-muted/70 p-1 text-xs font-medium">
        {(
          [
            ["palette", "Önerilen"],
            ["custom", "Özel renk"],
          ] as const
        ).map(([id, name]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "h-8 rounded-lg transition-colors",
              tab === id ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {name}
          </button>
        ))}
      </div>

      {tab === "palette" ? (
        <div className="grid grid-cols-5 gap-2.5">
          {PALETTE.map((p) => {
            const active = p.value === value;
            return (
              <button
                key={p.value}
                type="button"
                title={p.name}
                aria-label={p.name}
                aria-pressed={active}
                onClick={() => {
                  onChange(p.value);
                  onDone();
                }}
                className={cn(
                  "group relative grid aspect-square place-items-center rounded-full text-white transition-transform hover:scale-110",
                  active && "ring-2 ring-foreground/70 ring-offset-2 ring-offset-popover",
                )}
                style={{ background: p.value }}
              >
                {active && <Check className="size-4 drop-shadow" strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Doygunluk × parlaklık */}
          <div
            ref={area}
            onPointerDown={(e) => {
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
              pickArea(e);
            }}
            onPointerMove={(e) => e.buttons === 1 && pickArea(e)}
            className="relative h-36 cursor-crosshair touch-none overflow-hidden rounded-xl"
            style={{ background: `hsl(${hsv.h} 100% 50%)` }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-white to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
            <span
              className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.3),0_2px_6px_rgb(0_0_0/0.3)]"
              style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hsvToHex(hsv) }}
            />
          </div>
          {/* Ton */}
          <input
            type="range"
            min={0}
            max={359}
            value={Math.round(hsv.h)}
            onChange={(e) => applyHsv({ ...hsv, h: +e.target.value })}
            aria-label="Ton"
            className="h-3 w-full cursor-pointer appearance-none rounded-full [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-transparent [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_rgb(0_0_0/0.25),0_2px_6px_rgb(0_0_0/0.3)]"
            style={{
              background:
                "linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)",
            }}
          />
          {/* Hex + önizleme */}
          <div className="flex items-center gap-2">
            <span className="size-10 shrink-0 rounded-xl ring-1 ring-black/10" style={{ background: hsvToHex(hsv) }} />
            <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-input bg-card/70 px-3 font-mono text-sm focus-within:border-primary">
              <Pipette className="size-3.5 text-muted-foreground" />
              <input
                value={hexText}
                onChange={(e) => {
                  let t = e.target.value.trim();
                  if (t && !t.startsWith("#")) t = `#${t}`;
                  setHexText(t);
                  if (HEX.test(t)) {
                    setHsv(hexToHsv(t));
                    onChange(t.toLowerCase());
                  }
                }}
                maxLength={7}
                spellCheck={false}
                aria-label="Hex kodu"
                className={cn("h-full min-w-0 flex-1 bg-transparent uppercase outline-none", !HEX.test(hexText) && "text-destructive")}
              />
            </label>
            <button
              type="button"
              onClick={onDone}
              className="h-10 shrink-0 rounded-xl bg-primary px-3.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Tamam
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
