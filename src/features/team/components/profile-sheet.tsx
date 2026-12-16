"use client";

import { AnimatePresence, motion } from "motion/react";
import { Cake, Eye, EyeOff, Footprints, HandHeart, Lightbulb, PartyPopper, Phone, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { SCREENS } from "@/components/shell/nav";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Label, TextArea } from "@/components/ui/form-bits";
import { Floating } from "@/components/ui/floating";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { audit } from "@/stores/audit";
import { useWorkspace } from "@/stores/workspace";
import { saveProfilePrefs } from "../actions";
import { BIO_MAX, cleanTags, SHOW_KEYS, SHOW_LABEL, TAG_LEN, TAG_MAX, type ProfilePrefs, type ProfileShow } from "../profile";

const ICON: Record<keyof ProfileShow, typeof Footprints> = {
  iz: Footprints,
  projects: SCREENS.projeler.icon,
  thanks: HandHeart,
  phone: Phone,
  birthday: Cake,
  anniversary: PartyPopper,
};

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const pad = (n: number) => String(n).padStart(2, "0");
/** "03-17" → "17 Mart" */
const monthDayLabel = (v: string) => {
  const [m, d] = v.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
};

/**
 * "Profilin" — kişi ekip arkadaşlarına neyi göstereceğini seçer. Birkaç anahtar ve tek satırlık
 * "Hakkımda"; üstte kartının arkadaşlarına nasıl göründüğü canlı değişir.
 */
export function ProfileSheet({
  open,
  onClose,
  user,
  prefs,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  user: { id: string; name: string; title: string };
  prefs: ProfilePrefs;
  onSaved: (p: ProfilePrefs) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Profilin">
      {open && <Body user={user} prefs={prefs} onClose={onClose} onSaved={onSaved} />}
    </Sheet>
  );
}

function Body({
  user,
  prefs,
  onClose,
  onSaved,
}: {
  user: { id: string; name: string; title: string };
  prefs: ProfilePrefs;
  onClose: () => void;
  onSaved: (p: ProfilePrefs) => void;
}) {
  const [bio, setBio] = useState(prefs.bio);
  const [tags, setTags] = useState(prefs.tags);
  const [birthday, setBirthday] = useState(prefs.birthday);
  const [show, setShow] = useState(prefs.show);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const toast = useWorkspace((s) => s.toast);
  const shared = SHOW_KEYS.filter((k) => show[k]);
  const dirty =
    bio.trim() !== prefs.bio ||
    tags.join("\u0000") !== prefs.tags.join("\u0000") ||
    birthday !== prefs.birthday ||
    (Object.keys(show) as (keyof ProfileShow)[]).some((k) => show[k] !== prefs.show[k]);

  const save = () =>
    start(async () => {
      setError("");
      const r = await saveProfilePrefs({ bio, tags, birthday, show });
      if (!r.ok) return setError(r.error);
      const details = [
        ...(r.prefs.bio !== prefs.bio ? [r.prefs.bio ? `Hakkımda: “${r.prefs.bio}”` : "Hakkımda kaldırıldı"] : []),
        ...(r.prefs.tags.join(", ") !== prefs.tags.join(", ")
          ? [r.prefs.tags.length ? `Bana sorabilirsin: ${r.prefs.tags.join(", ")}` : "Etiketler kaldırıldı"]
          : []),
        // Doğum gününün kendisi kayda yazılmaz (kişisel), yalnızca değiştiği
        ...(r.prefs.birthday !== prefs.birthday ? ["Doğum günü güncellendi"] : []),
        ...(Object.keys(r.prefs.show) as (keyof ProfileShow)[])
          .filter((k) => r.prefs.show[k] !== prefs.show[k])
          .map((k) => `${SHOW_LABEL[k].title}: ${r.prefs.show[k] ? "gizli → açık" : "açık → gizli"}`),
      ];
      if (details.length) audit("member.profile", { type: "member", id: user.id, name: user.name }, details);
      onSaved(r.prefs);
      toast("Profilin güncellendi ✨");
      onClose();
    });

  return (
    <div className="space-y-6 px-5 pb-6">
      {/* Arkadaşlarının gördüğü kart: yazdıkça ve anahtarlar değiştikçe canlı */}
      <div className="rounded-2xl bg-muted/50 p-4">
        <p className="text-xs text-muted-foreground">Arkadaşların kartını böyle görür</p>
        <div className="mt-3 flex items-center gap-3">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.title}</p>
          </div>
        </div>
        <AnimatePresence initial={false} mode="popLayout">
          {bio.trim() && (
            <motion.p
              key="bio"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-3 line-clamp-2 text-sm text-foreground/80"
            >
              {bio.trim()}
            </motion.p>
          )}
        </AnimatePresence>
        {tags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1">
            <Lightbulb className="size-3.5 text-primary" aria-hidden />
            {tags.map((t) => (
              <span key={t} className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                {t}
              </span>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SHOW_KEYS.map((k) => {
            const Icon = ICON[k];
            return (
              <span
                key={k}
                className={cn(
                  "flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs transition-all duration-300",
                  show[k]
                    ? "shadow-soft bg-card text-foreground"
                    : "text-muted-foreground/60 line-through decoration-muted-foreground/40",
                )}
              >
                <Icon className="size-3.5" />
                {SHOW_LABEL[k].title}
              </span>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <Label>Hakkımda</Label>
          <span
            className={cn(
              "text-[11px] tabular-nums",
              bio.length > BIO_MAX - 15 ? "text-primary" : "text-muted-foreground",
            )}
          >
            {bio.length}/{BIO_MAX}
          </span>
        </div>
        <TextArea
          value={bio}
          maxLength={BIO_MAX}
          rows={2}
          onChange={(e) => setBio(e.target.value.replace(/\n/g, " "))}
          placeholder="Kendini bir cümleyle anlat… ör. Kahvesiz kod yazmam ☕"
          className="min-h-0"
        />
      </div>

      <TagInput tags={tags} onChange={setTags} />

      <div>
        <h3 className="font-display text-base font-semibold tracking-tight">Ekip arkadaşların ne görsün?</h3>
        <ul className="mt-2 divide-y divide-border/70">
          {SHOW_KEYS.map((k) => {
            const Icon = ICON[k];
            return (
              <li key={k}>
                <label className="flex cursor-pointer items-center gap-3 py-3">
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-300",
                      show[k] ? "bg-primary/12 text-primary" : "bg-muted text-muted-foreground",
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{SHOW_LABEL[k].title}</span>
                    <span className="block text-xs text-muted-foreground">{SHOW_LABEL[k].line}</span>
                  </span>
                  <span className="hidden text-muted-foreground sm:block" aria-hidden>
                    {show[k] ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </span>
                  <Switch
                    checked={show[k]}
                    onChange={(v) => setShow((s) => ({ ...s, [k]: v }))}
                    label={SHOW_LABEL[k].title}
                  />
                </label>
              </li>
            );
          })}
        </ul>
        <p className="mt-1 text-xs text-muted-foreground">
          {shared.length
            ? "Kapattıkların arkadaşlarına hiç gönderilmez."
            : "Hepsi kapalı: arkadaşların yalnızca adını, unvanını ve durumunu görür."}
        </p>
      </div>

      <div>
        <h3 className="font-display text-base font-semibold tracking-tight">Kutlamalar</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          İstersen o gün ekip seni kutlar. Yalnızca açtığın görünür; yöneticin ve patron da kapalıysa görmez.
        </p>
        <ul className="mt-1 divide-y divide-border/70">
          <li>
            <BirthdayRow
              value={show.birthday ? birthday : ""}
              onChange={(v) => {
                // Kapatınca tarih de silinir: gizli bir doğum günü hiç saklanmaz
                setBirthday(v);
                setShow((s) => ({ ...s, birthday: !!v }));
              }}
            />
          </li>
          <li>
            <label className="flex cursor-pointer items-center gap-3 py-3">
              <CelebIcon k="anniversary" on={show.anniversary} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{SHOW_LABEL.anniversary.title}</span>
                <span className="block text-xs text-muted-foreground">{SHOW_LABEL.anniversary.line}</span>
              </span>
              <Switch
                checked={show.anniversary}
                onChange={(v) => setShow((s) => ({ ...s, anniversary: v }))}
                label={SHOW_LABEL.anniversary.title}
              />
            </label>
          </li>
        </ul>
      </div>

      <div className="flex gap-3 border-t border-border/70 pt-4 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
        <p>
          Yöneticin ve patron her zaman tam profilini görür; bu ayar yalnızca ekip arkadaşların için. Ad, avatar ve
          telefonunu{" "}
          <Link href="/hesabim" className="font-medium text-primary hover:underline">
            Hesabım
          </Link>
          {"'dan"} değiştirebilirsin.
        </p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Vazgeç
        </Button>
        <Button onClick={save} disabled={!dirty || pending}>
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </Button>
      </div>
    </div>
  );
}

function CelebIcon({ k, on }: { k: "birthday" | "anniversary"; on: boolean }) {
  const Icon = ICON[k];
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-300",
        on ? "bg-primary/12 text-primary" : "bg-muted text-muted-foreground",
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}

/**
 * Doğum günü satırı: açıkken soldaki simge bir takvim yaprağına döner ("17 / Mart").
 * Yaprağa ya da tarihe dokununca küçük bir pencerede ay şeridi ve gün ızgarası açılır. Yıl hiç sorulmaz.
 */
function BirthdayRow({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const leaf = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const on = !!value;
  const [m, d] = on ? value.split("-").map(Number) : [new Date().getMonth() + 1, 0];
  return (
    <div className="flex items-center gap-3 py-3">
      {on ? (
        <motion.button
          ref={leaf}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={`Doğum günün: ${monthDayLabel(value)}. Değiştir`}
          aria-expanded={open}
          initial={{ rotateX: -90 }}
          animate={{ rotateX: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 22 }}
          className="flex h-10 w-9 shrink-0 origin-top flex-col overflow-hidden rounded-lg bg-card text-center shadow-[0_6px_14px_-8px_rgb(var(--shadow-color)/0.5)] ring-1 ring-border transition-transform hover:-rotate-3"
        >
          <span className="bg-primary py-px text-[9px] leading-tight font-semibold text-primary-foreground">
            {MONTHS[m - 1].slice(0, 3)}
          </span>
          <span className="grid flex-1 place-items-center font-display text-base leading-none font-semibold">{d}</span>
        </motion.button>
      ) : (
        <CelebIcon k="birthday" on={false} />
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{SHOW_LABEL.birthday.title}</span>
        <span className="block text-xs text-muted-foreground">
          {on ? (
            <>
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="font-medium text-primary hover:underline"
              >
                {monthDayLabel(value)}
              </button>
              {" · yılın hiç görünmez"}
            </>
          ) : (
            SHOW_LABEL.birthday.line
          )}
        </span>
      </span>
      <Switch
        checked={on}
        onChange={(v) => {
          // Açılınca bu ayın 1'i ile başlar ve takvim hemen açılır
          onChange(v ? `${pad(m)}-01` : "");
          setOpen(v);
        }}
        label={SHOW_LABEL.birthday.title}
      />
      <Floating anchor={leaf} open={open && on} onClose={() => setOpen(false)} width={288} label="Doğum günün">
        <p className="px-1 font-display text-sm font-semibold">Doğum günün</p>
        <p className="px-1 text-xs text-muted-foreground">Yalnızca gün ve ay; yıl hiç sorulmaz.</p>
        <div className="mt-3 grid grid-cols-6 gap-1" role="radiogroup" aria-label="Ay">
          {MONTHS.map((name, i) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={m === i + 1}
              aria-label={name}
              onClick={() => onChange(`${pad(i + 1)}-${pad(Math.min(d, MONTH_DAYS[i]))}`)}
              className={cn(
                "h-8 rounded-lg text-xs transition-colors",
                m === i + 1 ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-muted",
              )}
            >
              {name.slice(0, 3)}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1 border-t border-border/70 pt-3" role="radiogroup" aria-label="Gün">
          {Array.from({ length: MONTH_DAYS[m - 1] }, (_, i) => i + 1).map((day) => (
            <button
              key={day}
              type="button"
              role="radio"
              aria-checked={d === day}
              onClick={() => {
                onChange(`${pad(m)}-${pad(day)}`);
                setOpen(false);
              }}
              className={cn(
                "grid aspect-square place-items-center rounded-full text-xs tabular-nums transition-colors",
                d === day ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-muted",
              )}
            >
              {day}
            </button>
          ))}
        </div>
      </Floating>
    </div>
  );
}

/** "Bana sorabilirsin": Enter ya da virgülle eklenir, × ile çıkar; boşken geri silme son etiketi alır */
function TagInput({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const full = tags.length >= TAG_MAX;
  const add = (raw: string) => {
    const next = cleanTags([...tags, ...raw.split(",")]);
    onChange(next);
    setDraft("");
  };
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <Label>Bana sorabilirsin</Label>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {tags.length}/{TAG_MAX}
        </span>
      </div>
      <div
        className={cn(
          "flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-input bg-card/70 px-2 py-1.5 transition-[border-color,box-shadow]",
          "focus-within:border-primary focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]",
        )}
      >
        <AnimatePresence initial={false}>
          {tags.map((t) => (
            <motion.span
              key={t}
              layout
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="flex h-7 items-center gap-1 rounded-full bg-primary/10 pr-1 pl-2.5 text-xs font-medium text-primary"
            >
              {t}
              <button
                type="button"
                onClick={() => onChange(tags.filter((x) => x !== t))}
                aria-label={`${t} etiketini kaldır`}
                className="grid size-5 place-items-center rounded-full transition-colors hover:bg-primary/15"
              >
                <X className="size-3" />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        {!full && (
          <input
            value={draft}
            maxLength={TAG_LEN}
            onChange={(e) => {
              const v = e.target.value;
              if (v.includes(",")) add(v);
              else setDraft(v);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (draft.trim()) add(draft);
              } else if (e.key === "Backspace" && !draft && tags.length) onChange(tags.slice(0, -1));
            }}
            onBlur={() => draft.trim() && add(draft)}
            placeholder={tags.length ? "Bir tane daha…" : "ör. Figma, SQL, Muhasebe"}
            aria-label="Uzmanlık etiketi ekle"
            className="h-7 min-w-28 flex-1 bg-transparent px-1.5 text-sm outline-none placeholder:text-muted-foreground/70"
          />
        )}
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {full ? "Beş etiket tamam. Birini çıkarıp yenisini ekleyebilirsin." : "Ekip seni bunlarla bulur: Ekip'te “figma” arayan seni görür."}
      </p>
    </div>
  );
}
