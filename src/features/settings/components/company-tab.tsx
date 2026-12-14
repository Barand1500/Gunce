"use client";

import { motion } from "motion/react";
import { useRef } from "react";
import { GunceMark } from "@/components/brand/gunce-logo";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TimeSelect } from "@/components/ui/time-select";
import { cn } from "@/lib/utils";
import { useSettings, type Company, type WorkHours } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { DayRuler, LineArea, LineInput, Row, Section, Warn, WeekLetters, dayPhrase, useAutosave } from "./parts";

/** Şirket sekmesi: antet · çalışma saatleri · şubeler */
export function CompanyTab() {
  return (
    <>
      <CompanyInfo />
      <WorkHoursSection />
      <BranchesSection />
    </>
  );
}

/* ─── Antet ──────────────────────────────────────────────── */

/** Seçilen görseli 256 px'e küçültüp data URL yapar (tarayıcıda saklanabilsin) */
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 256 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL(file.type === "image/jpeg" ? "image/jpeg" : "image/png", 0.9));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("görsel okunamadı"));
    };
    img.src = url;
  });
}

const isEmail = (s: string) => !s || /^\S+@\S+\.\S+$/.test(s);

function CompanyInfo() {
  const toast = useWorkspace((s) => s.toast);
  const company = useSettings((s) => s.company);
  const save = useSettings((s) => s.setCompany);
  const d = useAutosave<Company>(company, save, {
    delay: 900,
    valid: (c) => !!c.name.trim() && isEmail(c.email),
  });
  const v = d.value;
  const file = useRef<HTMLInputElement>(null);

  const pick = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast("Logo bir görsel olmalı", "info");
    if (f.size > 5 * 1024 * 1024) return toast("Logo en fazla 5 MB olabilir", "info");
    try {
      d.set({ logo: await shrink(f) });
    } catch {
      toast("Görsel okunamadı", "info");
    }
  };

  return (
    <Section id="bilgiler" num="2.1" title="Antet" note="Raporların, e-postaların ve sürüm notlarının başında durur.">
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(340px,420px)] 2xl:gap-16">
        {/* Alanlar */}
        <div className="@container order-2 xl:order-1">
          <Row label="Logo" hint="Kare görseller en iyisi · en fazla 5 MB">
            <input
              ref={file}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              onClick={() => file.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void pick(e.dataTransfer.files?.[0]);
              }}
              className="font-serif text-[1.02rem] text-primary italic underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
            >
              {v.logo ? "Logoyu değiştir" : "Logo yükle ya da buraya sürükle"}
            </button>
            {v.logo && (
              <button
                onClick={() => d.set({ logo: null })}
                className="text-sm text-muted-foreground transition-colors hover:text-destructive"
              >
                kaldır
              </button>
            )}
          </Row>
          <Row label="Şirket adı">
            <LineInput
              aria-label="Şirket adı"
              value={v.name}
              maxLength={80}
              onChange={(e) => d.set({ name: e.target.value })}
            />
            {!v.name.trim() && <Warn>Şirketin bir adı olmalı.</Warn>}
          </Row>
          <Row label="Slogan" hint="Adın altında, italik">
            <LineInput
              aria-label="Slogan"
              value={v.slogan}
              maxLength={90}
              placeholder="Her gün, bir iz."
              onChange={(e) => d.set({ slogan: e.target.value })}
            />
          </Row>
          <Row label="Adres" align="start">
            <LineArea
              aria-label="Adres"
              rows={2}
              maxLength={240}
              value={v.address}
              onChange={(e) => d.set({ address: e.target.value })}
            />
          </Row>
          <Row label="Telefon">
            <LineInput
              aria-label="Telefon"
              inputMode="tel"
              placeholder="0384 000 00 00"
              value={v.phone}
              onChange={(e) => d.set({ phone: e.target.value.replace(/[^\d+\s()-]/g, "") })}
              className="max-w-xs"
            />
          </Row>
          <Row label="Web sitesi">
            <LineInput
              aria-label="Web sitesi"
              placeholder="ornek.com"
              value={v.web}
              onChange={(e) => d.set({ web: e.target.value.trim() })}
            />
          </Row>
          <Row label="E-posta" hint="Genel iletişim adresi">
            <LineInput
              aria-label="E-posta"
              type="email"
              placeholder="info@ornek.com"
              value={v.email}
              onChange={(e) => d.set({ email: e.target.value.trim() })}
            />
            {!isEmail(v.email) && <Warn>Bu adres geçerli görünmüyor.</Warn>}
          </Row>
          <Row label="Vergi" hint="Faturalarda kullanılır">
            <div className="grid w-full gap-x-6 gap-y-2 @md:grid-cols-[1fr_12rem]">
              <LineInput
                aria-label="Vergi dairesi"
                placeholder="Vergi dairesi"
                value={v.taxOffice}
                onChange={(e) => d.set({ taxOffice: e.target.value })}
              />
              <LineInput
                aria-label="Vergi no"
                inputMode="numeric"
                placeholder="Vergi no"
                value={v.taxNo}
                onChange={(e) => d.set({ taxNo: e.target.value.replace(/\D/g, "").slice(0, 11) })}
                className="font-mono"
              />
            </div>
          </Row>
        </div>

        {/* Canlı antet önizlemesi */}
        <div className="order-1 xl:order-2">
          <div className="xl:sticky xl:top-28">
            <Letterhead c={v} />
          </div>
        </div>
      </div>
    </Section>
  );
}

/** Kâğıt: hafif eğik, gölgeli antet — alanlar yazıldıkça güncellenir */
function Letterhead({ c }: { c: Company }) {
  const contact = [c.phone, c.web, c.email].filter(Boolean);
  return (
    <figure className="mx-auto max-w-[420px] py-4">
      <motion.div
        initial={{ rotate: -2.2, y: 8, opacity: 0 }}
        animate={{ rotate: -1.4, y: 0, opacity: 1 }}
        whileHover={{ rotate: 0, y: -2 }}
        transition={{ type: "spring", stiffness: 160, damping: 20 }}
        className="relative aspect-[1/0.95] bg-card px-8 pt-8 pb-7 shadow-[0_1px_0_var(--border),0_24px_50px_-24px_rgb(var(--shadow-color)/0.45),0_4px_12px_-6px_rgb(var(--shadow-color)/0.2)] sm:aspect-[1/1.18]"
      >
        {/* Kâğıdın üst kenarında ince mürekkep */}
        <span className="absolute inset-x-0 top-0 h-1 bg-primary" />
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden">
            {c.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.logo} alt="" className="size-full object-contain" />
            ) : (
              <GunceMark size={34} />
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-lg leading-tight font-semibold tracking-tight">
              {c.name || "Şirket adı"}
            </p>
            <p className="truncate font-serif text-sm text-muted-foreground italic">{c.slogan || "—"}</p>
          </div>
        </div>

        {/* Mektup gövdesi: soluk çizgiler */}
        <div className="mt-8 space-y-3" aria-hidden>
          <p className="font-serif text-sm text-muted-foreground italic">Sayın ilgili,</p>
          {[92, 100, 84, 96, 60].map((w, i) => (
            <span key={i} className="block h-[3px] rounded-full bg-muted" style={{ width: `${w}%` }} />
          ))}
          <p className="pt-2 font-serif text-sm text-muted-foreground italic">Saygılarımızla.</p>
        </div>

        {/* Alt bilgi */}
        <div className="absolute inset-x-8 bottom-6 border-t border-border pt-2.5 font-mono text-[10px] leading-relaxed text-muted-foreground">
          {c.address && <p className="truncate">{c.address.replace(/\n/g, " · ")}</p>}
          <p className="truncate">{contact.length ? contact.join("  ·  ") : "iletişim bilgisi yok"}</p>
          {(c.taxOffice || c.taxNo) && (
            <p className="truncate">
              {c.taxOffice} {c.taxNo && `VD · ${c.taxNo}`}
            </p>
          )}
        </div>
      </motion.div>
      <figcaption className="mt-4 text-center font-serif text-sm text-muted-foreground italic">
        antet önizlemesi — yazdıkça değişir
      </figcaption>
    </figure>
  );
}

/* ─── Çalışma saatleri ───────────────────────────────────── */

const LUNCH = [0, 30, 45, 60, 90];
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

function WorkHoursSection() {
  const work = useSettings((s) => s.work);
  const save = useSettings((s) => s.setWork);
  const check = (w: WorkHours) => {
    if (!w.days.length) return "En az bir çalışma günü seç.";
    if (toMin(w.end) <= toMin(w.start)) return "Mesai bitişi başlangıçtan sonra olmalı.";
    if (w.lunchMin > 0 && (toMin(w.lunchStart) < toMin(w.start) || toMin(w.lunchStart) + w.lunchMin > toMin(w.end)))
      return "Öğle arası mesai saatlerinin içinde olmalı.";
    return null;
  };
  const d = useAutosave<WorkHours>(work, save, { delay: 300, valid: (w) => !check(w) });
  const v = d.value;
  const problem = check(v);
  const total = toMin(v.end) - toMin(v.start) - v.lunchMin;
  const dur = `${Math.floor(total / 60)} saat${total % 60 ? ` ${total % 60} dakika` : ""}`;

  return (
    <Section
      id="mesai"
      num="2.2"
      title="Çalışma saatleri"
      note={problem ? undefined : `${dayPhrase(v.days)}, günde ${dur}.`}
    >
      <DayRuler work={v} />
      <div className="mt-6">
        <Row label="Mesai" hint="Çizelge bir saat öncesinden başlar">
          <TimeSelect
            label="Mesai başlangıcı"
            value={v.start}
            onChange={(start) => d.set({ start })}
            min="05:00"
            max="13:00"
            className="w-32"
          />
          <span className="font-serif text-muted-foreground italic">ile</span>
          <TimeSelect
            label="Mesai bitişi"
            value={v.end}
            onChange={(end) => d.set({ end })}
            min="12:00"
            max="23:30"
            from={v.start}
            className="w-32"
          />
          <span className="font-serif text-muted-foreground italic">arası</span>
        </Row>
        <Row label="Öğle arası" hint="Cetvelde taralı kısım">
          <TimeSelect
            label="Öğle arası başlangıcı"
            value={v.lunchStart}
            onChange={(lunchStart) => d.set({ lunchStart })}
            min={v.start}
            max={v.end}
            step={15}
            className={cn("w-32", v.lunchMin === 0 && "pointer-events-none opacity-40")}
          />
          <Select
            label="Öğle arası süresi"
            value={String(v.lunchMin)}
            onChange={(m) => d.set({ lunchMin: Number(m) })}
            options={LUNCH.map((m) => ({ value: String(m), label: m ? `${m} dk` : "Yok" }))}
            className="w-28"
          />
        </Row>
        <Row label="Günler" hint="Diğer günlerde çizelge boş görünür">
          <WeekLetters value={v.days} onChange={(days) => d.set({ days })} />
        </Row>
        {problem && (
          <div className="border-t border-border/70 pt-3">
            <Warn>{problem}</Warn>
          </div>
        )}
      </div>
    </Section>
  );
}

/* ─── Şubeler ────────────────────────────────────────────── */

function BranchesSection() {
  const antalya = useSettings((s) => s.antalya);
  const save = useSettings((s) => s.setAntalya);
  const d = useAutosave({ antalya }, (v) => save(v.antalya), { delay: 0 });

  return (
    <Section id="subeler" num="2.3" title="Şubeler" note="İki şehir, tek ekip.">
      <div className="grid gap-8 pt-2 sm:grid-cols-2 lg:gap-12">
        <Postcard
          city="Nevşehir"
          stamp="🎈"
          coords="38.62° K · 34.71° D"
          line="Yazılım ekibi · 7 kişi"
          tilt={-1.2}
          foot={<span className="font-serif text-success italic">açık</span>}
        />
        <Postcard
          city="Antalya"
          stamp="🌊"
          coords="36.89° K · 30.71° D"
          line="Satış ekibi · patronun masası"
          tilt={1}
          muted={!d.value.antalya}
          foot={
            <span className="flex items-center gap-2">
              <span className="font-serif text-muted-foreground italic">
                satış modülü {d.value.antalya ? "açık" : "kapalı"}
              </span>
              <Switch
                checked={d.value.antalya}
                onChange={(on) => d.set({ antalya: on })}
                label="Antalya satış modülü"
              />
            </span>
          }
        />
      </div>
    </Section>
  );
}

function Postcard({
  city,
  stamp,
  coords,
  line,
  tilt,
  muted,
  foot,
}: {
  city: string;
  stamp: string;
  coords: string;
  line: string;
  tilt: number;
  muted?: boolean;
  foot: React.ReactNode;
}) {
  return (
    <motion.div
      initial={false}
      animate={{ rotate: tilt }}
      whileHover={{ rotate: 0, y: -2 }}
      transition={{ type: "spring", stiffness: 180, damping: 20 }}
      className="relative bg-card p-6 shadow-[0_1px_0_var(--border),0_18px_40px_-22px_rgb(var(--shadow-color)/0.45)]"
    >
      {/* Pul */}
      <span className="absolute top-5 right-5 grid size-14 rotate-3 place-items-center border-2 border-dashed border-border text-2xl">
        {stamp}
      </span>
      <p className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">{coords}</p>
      <p className={cn("mt-6 font-serif text-5xl tracking-tight", muted && "text-muted-foreground")}>{city}</p>
      <p className="mt-2 font-serif text-base text-muted-foreground italic">{line}</p>
      {/* Adres çizgileri */}
      <div className="mt-5 space-y-2.5" aria-hidden>
        <span className="block h-px bg-border" />
        <span className="block h-px w-4/5 bg-border" />
      </div>
      <div className="mt-4 flex justify-end text-sm">{foot}</div>
    </motion.div>
  );
}
