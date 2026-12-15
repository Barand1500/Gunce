"use client";

import { useState } from "react";
import { Avatar, AvatarStack } from "@/components/ui/avatar";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { User } from "@/server/types";
import { useSettings } from "@/stores/settings";
import type { Recap } from "../data";

/**
 * Özet dosyasının kâğıt sayfaları. Ölçüler "em": sayfanın yazı boyu sayfa genişliğinden gelir,
 * sayfa büyüyüp küçülse de (masaüstü / telefon / fotoğraf) dizgi aynı kalır.
 * Renkler: kâğıt (--paper*), mürekkep, mühür ve grafik token'ları.
 */

export type PageProps = { recap: Recap; users: User[]; range: string };
export type PageDef = { id: string; title: string; Body: (p: PageProps) => React.ReactNode };

const ink = "text-[var(--paper-ink)]";
const soft = "text-[color-mix(in_srgb,var(--paper-ink)_58%,transparent)]";
const rule = "border-[var(--paper-line)]";

const fmt = (n: number) => n.toLocaleString("tr-TR");

/** Dönemin tarih aralığı: "9–15 Aralık", "Aralık 2026", "16 Kasım – 15 Aralık" */
export function periodRange(period: Recap["period"], nowIso: string) {
  const end = new Date(nowIso);
  const day = (d: Date) => d.toLocaleDateString("tr-TR", { day: "numeric" });
  const dm = (d: Date) => d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
  if (period === "month") return end.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
  const start = new Date(end);
  start.setDate(end.getDate() - (period === "week" ? 6 : 29));
  return start.getMonth() === end.getMonth() ? `${day(start)}–${dm(end)}` : `${dm(start)} – ${dm(end)}`;
}

/* ─── Ortak parçalar ─── */

function Title({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <header>
      <h2 className={cn("font-display text-[2.05em] leading-[1.02] font-semibold tracking-tight text-balance", ink)}>{children}</h2>
      {sub && <p className={cn("mt-[0.5em] text-[0.98em] leading-snug", soft)}>{sub}</p>}
    </header>
  );
}

function Figure({ value, label, tone }: { value: React.ReactNode; label: string; tone?: string }) {
  return (
    <div className="min-w-0">
      <div className={cn("font-display text-[2.3em] leading-none font-semibold tracking-tight tabular-nums", tone ?? ink)}>{value}</div>
      <div className={cn("mt-[0.35em] text-[0.82em] leading-tight", soft)}>{label}</div>
    </div>
  );
}

/** Noktalı önderli satır (içindekiler / döküm gibi) */
function Leader({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-[0.5em] py-[0.42em]">
      <span className={cn("shrink-0 text-[0.95em]", ink)}>{label}</span>
      <span aria-hidden className="mb-[0.28em] min-w-[1em] flex-1 border-b border-dotted border-[color-mix(in_srgb,var(--paper-ink)_30%,transparent)]" />
      <span className={cn("shrink-0 font-display text-[1.05em] font-semibold tabular-nums", ink)}>{value}</span>
    </div>
  );
}

/* ─── Grafik: dikey çubuklar (en yoğun gün) ───
 * Tek seri: renk = vurgu (en yüksek) + sönük (diğerleri). Değer yalnızca tepedekinde yazar,
 * diğerleri üstüne gelince görünür. Yazılar kâğıt mürekkebiyle. */
function Bars({ bars, top }: { bars: { label: string; value: number }[]; top: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...bars.map((b) => b.value), 1);
  return (
    <div className="mt-auto">
      <div className={cn("relative flex h-[11em] items-end gap-[0.9em] border-b", rule)} role="img" aria-label={bars.map((b) => `${b.label} ${b.value}`).join(", ")}>
        {bars.map((b) => {
          const isTop = b.label === top;
          const shown = isTop || hover === b.label;
          return (
            <div
              key={b.label}
              className="relative flex h-full flex-1 cursor-default flex-col items-center justify-end"
              onPointerEnter={() => setHover(b.label)}
              onPointerLeave={() => setHover(null)}
            >
              <span
                className={cn(
                  "mb-[0.3em] font-display text-[0.95em] font-semibold tabular-nums transition-opacity",
                  ink,
                  shown ? "opacity-100" : "opacity-0",
                )}
              >
                {b.value}
              </span>
              <div
                className="w-full max-w-[2.1em] rounded-t-[4px] transition-colors"
                style={{
                  height: `${(b.value / max) * 82}%`,
                  background: isTop ? "var(--chart-1)" : "color-mix(in srgb, var(--paper-ink) 16%, transparent)",
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-[0.45em] flex gap-[0.9em]">
        {bars.map((b) => (
          <span key={b.label} className={cn("flex-1 text-center text-[0.8em]", b.label === top ? ink : soft)}>
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ─── Sayfalar ─── */

function Opening({ recap, users }: PageProps) {
  const team = users.filter((u) => u.role !== "OWNER");
  return (
    <>
      <Title sub={`${recap.teamSize} kişilik ekibin ${recap.noun} bıraktığı iz, sayfa sayfa.`}>
        {recap.title}{" "}
        <span className="font-serif font-normal italic">neler oldu?</span>
      </Title>
      <div className={cn("mt-[1.8em] grid grid-cols-3 gap-[1em] border-y py-[1.2em]", rule)}>
        <Figure value={fmt(recap.tasksDone)} label="görev bitti" />
        <Figure value={fmt(recap.reports)} label="rapor yazıldı" />
        <Figure value={`%${recap.onTimePct}`} label="rapor zamanında" tone="text-[var(--chart-1)]" />
      </div>
      <div className="mt-auto flex items-end justify-between gap-[1em]">
        <div>
          <p className={cn("text-[0.82em]", soft)}>Bu dosyada</p>
          <p className={cn("mt-[0.2em] text-[0.95em] leading-snug", ink)}>
            En yoğun gün, dönemin yıldızı, en çok ilerleyen proje ve birkaç küçük sürpriz.
          </p>
        </div>
        <AvatarStack names={team.map((u) => u.name)} max={5} size="sm" />
      </div>
    </>
  );
}

function Tasks({ recap }: PageProps) {
  const diff = recap.tasksDone - recap.tasksPrev;
  const pct = recap.tasksPrev ? Math.round((diff / recap.tasksPrev) * 100) : 0;
  const max = Math.max(recap.tasksDone, recap.tasksPrev, 1);
  const rows = [
    { label: "Önceki dönem", value: recap.tasksPrev, color: "color-mix(in srgb, var(--paper-ink) 18%, transparent)" },
    { label: recap.title, value: recap.tasksDone, color: "var(--chart-1)" },
  ];
  return (
    <>
      <Title sub={diff >= 0 ? `Önceki döneme göre ${diff} görev, yani %${pct} daha fazla.` : `Önceki döneme göre ${-diff} görev daha az.`}>
        {fmt(recap.tasksDone)} görev kapandı
      </Title>
      <div className="mt-auto space-y-[1.1em]" role="img" aria-label={rows.map((r) => `${r.label}: ${r.value}`).join(", ")}>
        {rows.map((r) => (
          <div key={r.label}>
            <div className="flex items-baseline justify-between">
              <span className={cn("text-[0.88em]", soft)}>{r.label}</span>
              <span className={cn("font-display text-[1.15em] font-semibold tabular-nums", ink)}>{r.value}</span>
            </div>
            <div className="mt-[0.35em] h-[0.55em] overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--paper-ink)_6%,transparent)]">
              <div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function Busiest({ recap }: PageProps) {
  const top = recap.busiest.bars.reduce((a, b) => (b.value > a.value ? b : a));
  return (
    <>
      <Title sub={`${recap.busiest.value} iş tek ${recap.period === "week" ? "günde" : "haftada"} kapandı. Sakin olanlar da görünsün diye hepsi burada.`}>
        En yoğun {recap.period === "week" ? "gün" : "hafta"}: {recap.busiest.label}
      </Title>
      <Bars bars={recap.busiest.bars} top={top.label} />
    </>
  );
}

function Star({ recap }: PageProps) {
  const { user, thanks, quote } = recap.mvp;
  return (
    <>
      <Title sub={`${recap.noun.charAt(0).toLocaleUpperCase("tr")}${recap.noun.slice(1)} en çok teşekkür alan kişi.`}>Dönemin yıldızı</Title>
      <div className="mt-[1.6em] flex items-center gap-[1em]">
        <Avatar name={user.name} size="xl" className="ring-2 ring-[var(--paper-line)]" />
        <div className="min-w-0">
          <p className={cn("truncate font-display text-[1.5em] font-semibold", ink)}>{user.name}</p>
          <p className={cn("text-[0.9em]", soft)}>{thanks} teşekkür notu</p>
        </div>
      </div>
      <figure className={cn("mt-auto border-l-[3px] pl-[1em]", "border-[var(--chart-1)]")}>
        <blockquote className={cn("font-serif text-[1.45em] leading-snug italic", ink)}>“{quote}”</blockquote>
        <figcaption className={cn("mt-[0.5em] text-[0.82em]", soft)}>Ona yazılan son not</figcaption>
      </figure>
    </>
  );
}

function Project({ recap }: PageProps) {
  const { name, color, from, to } = recap.project;
  return (
    <>
      <Title sub={`Dönem başında %${from} idi, şimdi %${to}.`}>
        En çok ilerleyen: <span style={{ color }}>{name}</span>
      </Title>
      <div className="mt-auto">
        <div className="flex items-baseline justify-between">
          <span className={cn("font-display text-[3.2em] leading-none font-semibold tabular-nums", ink)}>%{to}</span>
          <span className="rounded-full px-[0.7em] py-[0.25em] text-[0.85em] font-semibold" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}>
            +{to - from} puan
          </span>
        </div>
        {/* Başlangıç (sönük) → bugün (renkli) */}
        <div className="relative mt-[0.9em] h-[0.7em] rounded-full bg-[color-mix(in_srgb,var(--paper-ink)_7%,transparent)]" role="img" aria-label={`%${from}'den %${to}'e`}>
          <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${to}%`, background: color }} />
          <div className="absolute inset-y-0 left-0 rounded-full bg-[color-mix(in_srgb,var(--paper)_45%,transparent)]" style={{ width: `${from}%` }} />
          <span className="absolute -top-[0.3em] h-[1.3em] w-[2px] rounded-full bg-[var(--paper-ink)]" style={{ left: `calc(${from}% - 1px)` }} />
        </div>
        <div className={cn("mt-[0.5em] flex justify-between text-[0.8em]", soft)}>
          <span>Dönem başı %{from}</span>
          <span>Bugün %{to}</span>
        </div>
      </div>
    </>
  );
}

const SHOWN_BRANCHES = 4;

/** Şirketin kendi şubeleri (Ayarlar'dan): her birinde aynı ölçüler, kaç şube olursa olsun */
function Branches({ recap }: PageProps) {
  const known = useSettings((s) => s.branches);
  const rows = recap.branches.map((b) => {
    const k = known.find((x) => x.id === b.id);
    return { ...b, name: k?.name ?? "Şube", icon: k?.icon ?? "🏢" };
  });
  const shown = rows.slice(0, SHOWN_BRANCHES);
  const more = rows.length - shown.length;
  const sub = rows.length > 1 ? `${rows.length} şube, tek dosya.` : "Tek şube, tek dosya.";
  return (
    <>
      <Title sub={sub}>Şubelerden</Title>
      <ul className="mt-auto">
        {shown.map((b) => (
          <li key={b.id} className={cn("flex items-center gap-[0.8em] border-t py-[0.7em] first:border-t-0", rule)}>
            <span aria-hidden className="grid size-[2.2em] shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--paper-ink)_7%,transparent)] text-[1.1em]">
              {b.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate font-display text-[1.1em] font-semibold", ink)}>{b.name}</span>
              <span className={cn("block text-[0.8em]", soft)}>{b.people} kişi</span>
            </span>
            <span className="text-right">
              <span className={cn("block font-display text-[1.05em] font-semibold tabular-nums", ink)}>{fmt(b.tasks)} görev</span>
              <span className={cn("block text-[0.8em] tabular-nums", soft)}>{fmt(b.reports)} rapor</span>
            </span>
          </li>
        ))}
      </ul>
      {more > 0 && <p className={cn("mt-[0.4em] text-[0.8em]", soft)}>ve {more} şube daha</p>}
    </>
  );
}

function Streak({ recap }: PageProps) {
  const { user, days } = recap.streak;
  const cells = Math.max(days, 5);
  return (
    <>
      <Title sub={`${firstName(user.name)} ${days} iş günü aralıksız rapor yazdı.`}>En uzun seri</Title>
      <div className="mt-[1.4em] flex items-center gap-[0.8em]">
        <Avatar name={user.name} size="lg" />
        <p className={cn("font-display text-[3em] leading-none font-semibold tabular-nums", ink)}>
          {days}
          <span className={cn("ml-[0.25em] text-[0.4em] font-normal", soft)}>gün</span>
        </p>
      </div>
      <div className="mt-auto flex flex-wrap gap-[0.35em]" role="img" aria-label={`${days} günlük seri`}>
        {Array.from({ length: cells }, (_, i) => (
          <span
            key={i}
            className="size-[1.25em] rounded-[3px]"
            style={{ background: i < days ? "var(--chart-1)" : "color-mix(in srgb, var(--paper-ink) 10%, transparent)", opacity: i < days ? 0.45 + (0.55 * (i + 1)) / days : 1 }}
          />
        ))}
      </div>
    </>
  );
}

function Emoji({ recap }: PageProps) {
  const { char, count, runnerUp } = recap.emoji;
  return (
    <>
      <Title sub="Sohbette en çok kullanılan tepki.">Ekibin emojisi</Title>
      <div className="mt-auto flex items-end justify-between gap-[1em]">
        <div>
          <span className="block text-[5.5em] leading-none">{char}</span>
          <p className={cn("mt-[0.3em] font-display text-[1.5em] font-semibold tabular-nums", ink)}>{fmt(count)} kez</p>
        </div>
        <div className="space-y-[0.4em] text-right">
          {runnerUp.map((e) => (
            <p key={e.char} className={cn("text-[1.05em] tabular-nums", soft)}>
              <span className="mr-[0.3em] text-[1.3em]">{e.char}</span>
              {e.count}
            </p>
          ))}
        </div>
      </div>
    </>
  );
}

function Closing({ recap }: PageProps) {
  return (
    <>
      <Title>Kısaca</Title>
      <div className="mt-[1em]">
        <Leader label="Biten görev" value={fmt(recap.tasksDone)} />
        <Leader label="Yazılan rapor" value={fmt(recap.reports)} />
        <Leader label="Zamanında rapor" value={`%${recap.onTimePct}`} />
        <Leader label="En uzun seri" value={`${recap.streak.days} gün`} />
        <Leader label="Dönemin yıldızı" value={firstName(recap.mvp.user.name)} />
      </div>
      <div className="relative mt-auto flex items-end justify-between">
        <p className={cn("font-display text-[1.25em] font-semibold", ink)}>İyi çalışmalar.</p>
        {/* Günce mührü */}
        <span
          aria-hidden
          className="grid size-[4.6em] -rotate-12 place-items-center rounded-full border-[0.18em] border-double font-display text-[0.8em] leading-tight font-bold text-[var(--seal)] opacity-80"
          style={{ borderColor: "var(--seal)" }}
        >
          <span className="text-center">
            GÜNCE
            <br />
            <span className="text-[0.75em] font-semibold">{recap.title}</span>
          </span>
        </span>
      </div>
    </>
  );
}

export const PAGES: PageDef[] = [
  { id: "acilis", title: "Açılış", Body: Opening },
  { id: "gorevler", title: "Görevler", Body: Tasks },
  { id: "yogun", title: "En yoğun gün", Body: Busiest },
  { id: "yildiz", title: "Dönemin yıldızı", Body: Star },
  { id: "proje", title: "En çok ilerleyen proje", Body: Project },
  { id: "subeler", title: "Şubelerden", Body: Branches },
  { id: "seri", title: "En uzun seri", Body: Streak },
  { id: "emoji", title: "Ekibin emojisi", Body: Emoji },
  { id: "kisaca", title: "Kısaca", Body: Closing },
];

/** Bir kâğıt sayfasının çerçevesi: üst bilgi, gövde, sayfa numarası, delgi delikleri */
export function Sheet({
  page,
  index,
  total,
  props,
  children,
}: {
  page: PageDef;
  index: number;
  total: number;
  props: PageProps;
  children?: React.ReactNode;
}) {
  const Body = page.Body;
  return (
    <div className="relative flex h-full flex-col bg-[var(--paper)] px-[2.1em] pt-[1.5em] pb-[1.2em] pl-[2.8em]">
      {/* Klasör delgisi */}
      <span aria-hidden className="absolute top-[22%] left-[0.95em] size-[0.7em] rounded-full bg-[color-mix(in_srgb,var(--paper-ink)_14%,transparent)] shadow-[inset_0_1px_1px_rgb(0_0_0/0.25)]" />
      <span aria-hidden className="absolute bottom-[22%] left-[0.95em] size-[0.7em] rounded-full bg-[color-mix(in_srgb,var(--paper-ink)_14%,transparent)] shadow-[inset_0_1px_1px_rgb(0_0_0/0.25)]" />
      <div className={cn("flex items-center justify-between border-b pb-[0.6em] text-[0.78em]", rule, soft)}>
        <span className="font-medium">Günce · Özet</span>
        <span>
          {props.recap.title} · {props.range}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col pt-[1.4em] pb-[1em]">
        <Body {...props} />
      </div>
      <div className={cn("flex items-center justify-between border-t pt-[0.55em] text-[0.75em]", rule, soft)}>
        <span>{page.title}</span>
        <span className="tabular-nums">
          {index + 1} / {total}
        </span>
      </div>
      {children}
    </div>
  );
}
