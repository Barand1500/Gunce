"use client";

import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff, Footprints, HandHeart, Phone, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { SCREENS } from "@/components/shell/nav";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Label, TextArea } from "@/components/ui/form-bits";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { audit } from "@/stores/audit";
import { useWorkspace } from "@/stores/workspace";
import { saveProfilePrefs } from "../actions";
import { BIO_MAX, SHOW_KEYS, SHOW_LABEL, type ProfilePrefs, type ProfileShow } from "../profile";

const ICON: Record<keyof ProfileShow, typeof Footprints> = {
  iz: Footprints,
  projects: SCREENS.projeler.icon,
  thanks: HandHeart,
  phone: Phone,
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
  const [show, setShow] = useState(prefs.show);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const toast = useWorkspace((s) => s.toast);
  const shared = SHOW_KEYS.filter((k) => show[k]);
  const dirty = bio.trim() !== prefs.bio || SHOW_KEYS.some((k) => show[k] !== prefs.show[k]);

  const save = () =>
    start(async () => {
      setError("");
      const r = await saveProfilePrefs({ bio, show });
      if (!r.ok) return setError(r.error);
      const details = [
        ...(r.prefs.bio !== prefs.bio ? [r.prefs.bio ? `Hakkımda: “${r.prefs.bio}”` : "Hakkımda kaldırıldı"] : []),
        ...SHOW_KEYS.filter((k) => r.prefs.show[k] !== prefs.show[k]).map(
          (k) => `${SHOW_LABEL[k].title}: ${r.prefs.show[k] ? "gizli → açık" : "açık → gizli"}`,
        ),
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
