"use client";

import { motion } from "motion/react";
import { IdCard, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { AvatarArt } from "@/components/avatars/avatar-art";
import { useAvatarId } from "@/components/avatars/avatar-registry";
import { ANIMAL_AVATARS, DEV_AVATARS, FORMAL_AVATARS, HUMAN_AVATARS, type AvatarSpec } from "@/components/avatars/presets";
import { useViewOnly } from "@/components/shell/view-as";
import { Button } from "@/components/ui/button";
import { Floating } from "@/components/ui/floating";
import { Segmented } from "@/components/ui/form-bits";
import { LineArea, LineInput, Panel, Warn, useSaveInk } from "@/features/settings/components/parts";
import { cn } from "@/lib/utils";
import type { User } from "@/server/types";
import { useProfile } from "@/stores/profile";
import { useWorkspace } from "@/stores/workspace";
import { requestEmailChange, saveProfile } from "../actions";
import { formatPhone } from "../data";
import { useAccount, type Identity } from "../store";

type Shelf = "insan" | "yazilim" | "hayvan" | "resmi";
const SHELVES: Record<Shelf, AvatarSpec[]> = {
  insan: HUMAN_AVATARS,
  yazilim: DEV_AVATARS,
  hayvan: ANIMAL_AVATARS,
  resmi: FORMAL_AVATARS,
};

/** Avatar rafı: büyük yüze dokununca açılır; seçim anında uygulanır ve kullanıcı kaydına yazılır */
export function FacePicker({ name }: { name: string }) {
  const current = useAvatarId(name);
  const setAvatar = useProfile((s) => s.setAvatar);
  const mark = useSaveInk((s) => s.mark);
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const viewOnly = useViewOnly();
  const [shelf, setShelf] = useState<Shelf>(
    () => (Object.keys(SHELVES) as Shelf[]).find((k) => SHELVES[k].some((a) => a.id === current)) ?? "insan",
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium">
          Yüzünü seç <span className="font-normal text-muted-foreground">· ekip seni her yerde bu yüzle görür</span>
        </p>
        <Segmented
          value={shelf}
          onChange={setShelf}
          className="w-full sm:w-[26rem]"
          options={[
            { value: "insan", label: "İnsanlar" },
            { value: "yazilim", label: "Yazılımcılar" },
            { value: "hayvan", label: "Hayvanlar" },
            { value: "resmi", label: "Resmî" },
          ]}
        />
      </div>
      <div className="-mx-1 mt-3 flex scrollbar-none gap-3 overflow-x-auto px-1 pt-2 pb-2">
        {SHELVES[shelf].map((a, i) => {
          const on = a.id === current;
          return (
            <motion.button
              key={a.id}
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.02, type: "spring", stiffness: 380, damping: 26 }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                if (on || viewOnly.guard()) return;
                const prev = current;
                setAvatar(name, a.id);
                mark();
                // Kayda yaz; kabuk (menü, kenar çubuğu, ekip listesi) yeni yüzü göstersin
                void saveProfile({ avatar: a.id }).then((res) => {
                  if (res.ok) return router.refresh();
                  if (prev) setAvatar(name, prev);
                  toast(res.error, "info");
                });
              }}
              aria-label={a.name}
              aria-pressed={on}
              className="group flex shrink-0 flex-col items-center gap-1.5"
            >
              <span
                className={cn(
                  "block size-14 overflow-hidden rounded-full transition-shadow",
                  on
                    ? "ring-[3px] ring-primary ring-offset-2 ring-offset-card"
                    : "opacity-85 ring-1 ring-border group-hover:opacity-100",
                )}
              >
                <AvatarArt spec={a} className="size-full" />
              </span>
              <span className={cn("text-xs", on ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {a.name}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

type Props = {
  user: User;
  city: string;
  value: Identity;
  onChange: (patch: Partial<Identity>) => void;
  /** Son 12 haftanın izi (gün başına iz sayısı, eskiden yeniye) */
  trail?: { days: number[]; active: number; streak: number; longest: number };
  className?: string;
};

/** Bilgilerim: ad + unvan, telefon + e-posta yan yana */
export function InfoPanel({ user, value, onChange, trail, className }: Props) {
  // Unvanları patron belirler; patron kendi unvanını yazabilir
  const canTitle = user.role === "OWNER";
  const phoneDigits = value.phone.replace(/\D/g, "");
  const phoneBad = phoneDigits.length > 0 && !/^05\d{9}$/.test(phoneDigits);

  return (
    <Panel
      id="kimlik"
      icon={IdCard}
      title="Bilgilerim"
      note="Yazdıkça yukarıdaki kartın da değişir."
      className={cn("flex flex-col", className)}
      bodyClassName="flex flex-1 flex-col pb-5"
    >
      <Pair>
        <Field label="Görünen ad" hint="Akışta ve sohbette bu yazar.">
          <LineInput
            value={value.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder={user.name}
            autoComplete="name"
            aria-label="Görünen ad"
          />
          {!value.name.trim() && <Warn>Adsız olmaz, en azından bir ad yaz.</Warn>}
        </Field>
        <Field label="Unvan" hint={canTitle ? "Kartında adının altında yazar." : "Unvanını patron belirler."}>
          {canTitle ? (
            <LineInput
              value={value.title}
              onChange={(e) => onChange({ title: e.target.value })}
              placeholder="Genel Müdür"
              aria-label="Unvan"
            />
          ) : (
            <ReadOnly>{value.title || "—"}</ReadOnly>
          )}
        </Field>
      </Pair>

      <Pair>
        <Field label="Telefon" hint="Yalnızca ekip görür.">
          <LineInput
            value={formatPhone(value.phone)}
            onChange={(e) => onChange({ phone: e.target.value.replace(/\D/g, "").slice(0, 11) })}
            inputMode="tel"
            autoComplete="tel"
            placeholder="0532 123 45 67"
            aria-label="Telefon"
            className="tabular-nums"
          />
          {phoneBad && <Warn>Numara 05 ile başlamalı ve 11 hane olmalı.</Warn>}
        </Field>
        <EmailField user={user} />
      </Pair>

      {trail && <TrailStrip trail={trail} />}
    </Panel>
  );
}

/** İki alan yan yana (dar ekranda alt alta) */
function Pair({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 border-b border-border/70 py-4 sm:grid-cols-2 sm:gap-5">{children}</div>;
}

/** Etiket üstte, alan altta */
function Field({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {hint && <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</div>}
      </div>
      <div className="mt-auto flex min-w-0 flex-col gap-1.5">{children}</div>
    </div>
  );
}

/** Değiştirilemeyen değer: alan gibi görünür ama soluk ve yazılamaz */
function ReadOnly({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex h-11 min-w-0 items-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 pr-1.5 pl-3.5 text-sm">
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {action}
    </div>
  );
}

/** 7 gün boyunca "Patrona iletildi" görünür; sonra yeniden istenebilir */
const REQUEST_TTL = 7 * 24 * 60 * 60 * 1000;

/**
 * Giriş e-postası: kişi kendisi değiştiremez. "Değişiklik iste" küçük bir pencere açar;
 * yeni adres (ve isteğe bağlı not) patrona bildirim olarak düşer, alanda "Patrona iletildi" kalır.
 */
function EmailField({ user }: { user: User }) {
  const owner = user.role === "OWNER";
  const viewOnly = useViewOnly();
  const toast = useWorkspace((s) => s.toast);
  const pending = useAccount((s) => s.emailRequest[user.id]);
  const setRequest = useAccount((s) => s.setEmailRequest);
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, startSend] = useTransition();
  // Sayfanın açıldığı an: süresi geçmiş istek gösterilmez (render saf kalsın diye bir kez okunur)
  const [openedAt] = useState(() => Date.now());
  const live = pending && openedAt - pending.at < REQUEST_TTL ? pending : null;

  const send = () => {
    if (viewOnly.guard()) return;
    setError(null);
    startSend(async () => {
      const res = await requestEmailChange({ email, note: note || undefined });
      if (!res.ok) return setError(res.error);
      setRequest(user.id, { email: email.trim().toLowerCase(), at: Date.now() });
      setOpen(false);
      setEmail("");
      setNote("");
      toast("İsteğin patrona iletildi ✉️");
    });
  };

  // Bekleyen istek ipucu satırına yazılır: alan büyümez, yanındaki Telefon kaymaz
  const hint = owner ? (
    "Giriş adresin. Ekip sayfasındaki kartından değişir."
  ) : live ? (
    <span className="flex min-w-0 items-baseline gap-1">
      <span className="truncate" title={live.email}>
        Bekleyen: <span className="text-foreground">{live.email}</span>
      </span>
      <span aria-hidden>·</span>
      <button
        type="button"
        onClick={() => (viewOnly.guard() ? undefined : setRequest(user.id, null))}
        className="shrink-0 underline-offset-2 hover:text-foreground hover:underline"
      >
        geri çek
      </button>
    </span>
  ) : (
    "Giriş adresin. Değişmesi için patrona sor."
  );

  return (
    <Field label="E-posta" hint={hint}>
      <ReadOnly
        action={
          owner ? null : live ? (
            <motion.span
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              title={`Yeni adres: ${live.email}`}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-info/12 px-2.5 py-1 text-xs font-medium text-info"
            >
              <motion.span
                initial={{ x: -6, y: 4, rotate: -20, opacity: 0 }}
                animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 16, delay: 0.1 }}
              >
                <Send className="size-3" />
              </motion.span>
              Patrona iletildi
            </motion.span>
          ) : (
            <button
              ref={anchor}
              type="button"
              onClick={() => (viewOnly.guard() ? undefined : setOpen((v) => !v))}
              aria-expanded={open}
              className="shrink-0 rounded-full px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
            >
              Değişiklik iste
            </button>
          )
        }
      >
        <span className="break-all">{user.email}</span>
      </ReadOnly>

      <Floating anchor={anchor} open={open} onClose={() => setOpen(false)} width={340} label="E-posta değişikliği iste">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="space-y-3 p-4"
        >
          <div>
            <p className="font-display text-base font-semibold tracking-tight">Yeni giriş adresin</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Patron onaylayınca bu adresle girersin.</p>
          </div>
          <LineInput
            type="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ad@sirket.com"
            aria-label="Yeni e-posta"
            autoComplete="email"
          />
          <LineArea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Kısa bir not (isteğe bağlı)"
            aria-label="Not"
            maxLength={240}
          />
          {error && <Warn>{error}</Warn>}
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" size="sm" disabled={sending || !email.trim()} className="rounded-full">
              <Send /> {sending ? "Gidiyor…" : "Patrona gönder"}
            </Button>
          </div>
        </form>
      </Floating>
    </Field>
  );
}

/**
 * Kartın dibi: son 12 haftanın izi — her gün ince bir çubuk. Kart, yanındaki Tercihler ile aynı
 * boyda durur; aradaki fark boşluk olarak kalmaz, çubuklar uzayarak kalan yeri doldurur.
 */
function TrailStrip({ trail }: { trail: NonNullable<Props["trail"]> }) {
  const days = trail.days.slice(-84);
  const max = Math.max(1, ...days);
  const tone = (n: number) =>
    n <= 0 ? "bg-muted" : n === 1 ? "bg-primary/35" : n === 2 ? "bg-primary/55" : n === 3 ? "bg-primary/75" : "bg-primary";
  return (
    <div className="flex min-h-36 flex-1 flex-col pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm font-medium">Son 12 haftadaki izin</p>
        <p className="text-xs text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">{trail.active}</span> günde iz · en uzun seri{" "}
          <span className="font-semibold text-foreground tabular-nums">{trail.longest}</span> gün
        </p>
      </div>
      <div
        className="mt-3 flex min-h-16 flex-1 items-end gap-[2px]"
        aria-label={`Son 12 hafta: ${trail.active} günde iz`}
        role="img"
      >
        {days.map((n, i) => (
          <motion.span
            key={i}
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.006, type: "spring", stiffness: 260, damping: 24 }}
            className={cn("block min-w-0 flex-1 origin-bottom rounded-[2px]", tone(n))}
            style={{ height: n <= 0 ? "6%" : `${18 + (n / max) * 82}%` }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
        <span>12 hafta önce</span>
        <span>bugün</span>
      </div>
    </div>
  );
}
