"use client";

import { motion } from "motion/react";
import { Building2, ImagePlus, MapPinned } from "lucide-react";
import { useRef } from "react";
import { GunceMark } from "@/components/brand/gunce-logo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useSettings, type Company } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { LineArea, LineInput, Panel, Row, Warn, dayRange, useAutosave } from "./parts";

/** Şirket sekmesi: şirket bilgileri · şubeler */
export function CompanyTab({ nev, ant }: { nev: string[]; ant: string[] }) {
  return (
    <div className="space-y-5">
      <CompanyInfo />
      <BranchesPanel nev={nev} ant={ant} />
    </div>
  );
}

/* ─── Şirket bilgileri ───────────────────────────────────── */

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

/** Logo dosya seçicisini dışarıdan (ör. üstteki büyük logoya dokununca) açmak için */
export const LOGO_INPUT_ID = "set-logo-input";

function CompanyInfo() {
  const toast = useWorkspace((s) => s.toast);
  const company = useSettings((s) => s.company);
  const save = useSettings((s) => s.setCompany);
  const d = useAutosave<Company>(company, save, {
    delay: 600,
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
    <Panel
      id="bilgiler"
      icon={Building2}
      title="Şirket bilgileri"
      note="Raporların, e-postaların ve sürüm notlarının başında bunlar yazar. Yazdıkça yukarıdaki logo da değişir."
    >
      <Row label="Logo" hint="Kare görseller en iyisi · en fazla 5 MB">
        <input
          ref={file}
          id={LOGO_INPUT_ID}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => file.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void pick(e.dataTransfer.files?.[0]);
          }}
          aria-label="Logo seç"
          className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-muted ring-1 ring-border transition-shadow hover:ring-primary/50"
        >
          {v.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={v.logo} alt="" className="size-full object-contain" />
          ) : (
            <GunceMark size={30} />
          )}
        </button>
        <Button variant="outline" size="sm" className="rounded-full" onClick={() => file.current?.click()}>
          <ImagePlus /> {v.logo ? "Değiştir" : "Logo yükle"}
        </Button>
        {v.logo && (
          <button
            type="button"
            onClick={() => d.set({ logo: null })}
            className="text-sm text-muted-foreground transition-colors hover:text-destructive"
          >
            Kaldır
          </button>
        )}
        <span className="hidden text-xs text-muted-foreground @xl:inline">ya da görseli buraya sürükle</span>
      </Row>
      <Row label="Şirket adı">
        <LineInput
          aria-label="Şirket adı"
          value={v.name}
          maxLength={80}
          onChange={(e) => d.set({ name: e.target.value })}
          className="max-w-md"
        />
        {!v.name.trim() && <Warn>Şirketin bir adı olmalı.</Warn>}
      </Row>
      <Row label="Slogan" hint="Adın altında yazar">
        <LineInput
          aria-label="Slogan"
          value={v.slogan}
          maxLength={90}
          placeholder="Her gün, bir iz."
          onChange={(e) => d.set({ slogan: e.target.value })}
          className="max-w-md"
        />
      </Row>
      <Row label="Adres" align="start">
        <LineArea
          aria-label="Adres"
          rows={2}
          maxLength={240}
          value={v.address}
          onChange={(e) => d.set({ address: e.target.value })}
          className="max-w-md"
        />
      </Row>
      <Row label="İletişim" hint="Telefon, web sitesi ve genel e-posta">
        <div className="grid w-full max-w-2xl gap-2 @xl:grid-cols-3">
          <LineInput
            aria-label="Telefon"
            inputMode="tel"
            placeholder="0384 000 00 00"
            value={v.phone}
            onChange={(e) => d.set({ phone: e.target.value.replace(/[^\d+\s()-]/g, "") })}
          />
          <LineInput
            aria-label="Web sitesi"
            placeholder="ornek.com"
            value={v.web}
            onChange={(e) => d.set({ web: e.target.value.trim() })}
          />
          <LineInput
            aria-label="E-posta"
            type="email"
            placeholder="info@ornek.com"
            value={v.email}
            onChange={(e) => d.set({ email: e.target.value.trim() })}
          />
        </div>
        {!isEmail(v.email) && <Warn>Bu e-posta adresi geçerli görünmüyor.</Warn>}
      </Row>
      <Row label="Vergi" hint="Faturalarda kullanılır">
        <div className="grid w-full max-w-md gap-2 @md:grid-cols-[1fr_10rem]">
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
            className="tabular-nums"
          />
        </div>
      </Row>
    </Panel>
  );
}

/* ─── Şubeler ────────────────────────────────────────────── */

function BranchesPanel({ nev, ant }: { nev: string[]; ant: string[] }) {
  const antalya = useSettings((s) => s.antalya);
  const work = useSettings((s) => s.work);
  const save = useSettings((s) => s.setAntalya);
  const d = useAutosave({ antalya }, (v) => save(v.antalya), { delay: 0 });
  const hours = `${work.start}–${work.end} · ${dayRange(work.days)}`;

  return (
    <Panel id="subeler" icon={MapPinned} title="Şubeler" note="İki şehir, tek ekip.">
      <Branch
        emoji="🎈"
        city="Nevşehir"
        line="Yazılım ekibi"
        hours={hours}
        people={nev}
        aside={<span className="rounded-full bg-success/12 px-2.5 py-1 text-xs font-semibold text-success">Açık</span>}
      />
      <Branch
        emoji="🌊"
        city="Antalya"
        line="Satış ekibi · patronun masası"
        hours={hours}
        muted={!d.value.antalya}
        people={ant}
        aside={
          <span className="flex items-center gap-2.5 text-xs text-muted-foreground">
            Satış modülü
            <Switch
              checked={d.value.antalya}
              onChange={(on) => d.set({ antalya: on })}
              label="Antalya satış modülü"
            />
          </span>
        }
      />
    </Panel>
  );
}

function Branch({
  emoji,
  city,
  line,
  hours,
  people,
  aside,
  muted,
}: {
  emoji: string;
  city: string;
  line: string;
  hours: string;
  people: string[];
  aside: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border/70 py-4 last:border-b-0 @xl:flex-nowrap">
      <motion.span
        whileHover={{ rotate: [0, -8, 8, 0], transition: { duration: 0.5 } }}
        className={cn("grid size-12 shrink-0 place-items-center rounded-full bg-muted text-2xl", muted && "grayscale")}
      >
        {emoji}
      </motion.span>
      <div className="min-w-0 flex-1 basis-40">
        <p className={cn("font-display text-lg font-semibold tracking-tight", muted && "text-muted-foreground")}>{city}</p>
        <p className="text-sm text-muted-foreground">
          {line} · <span className="tabular-nums">{hours}</span>
        </p>
      </div>
      <div className="flex w-full items-center justify-between gap-4 pl-16 @xl:w-auto @xl:justify-end @xl:pl-0">
        {people.length > 0 && (
          <span className="flex items-center gap-2">
            <span className="flex -space-x-2">
              {people.slice(0, 5).map((n) => (
                <Avatar key={n} name={n} size="sm" className="ring-2 ring-card" />
              ))}
            </span>
            <span className="text-xs text-muted-foreground">{people.length} kişi</span>
          </span>
        )}
        {aside}
      </div>
    </div>
  );
}
