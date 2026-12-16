"use client";

import { AnimatePresence, motion } from "motion/react";
import { CalendarHeart, Download, Flame, LogOut, Mail, MapPin, Pencil, Phone, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AvatarArt } from "@/components/avatars/avatar-art";
import { useAvatarId } from "@/components/avatars/avatar-registry";
import { avatarById } from "@/components/avatars/presets";
import { ROLE_LABEL } from "@/components/shell/profile-menu";
import { useViewOnly } from "@/components/shell/view-as";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useSignOut } from "@/features/auth/use-sign-out";
import { OrbitHero, SavedInk, useAutosave } from "@/features/settings/components/parts";
import { Mascot } from "@/features/tour/mascot";
import { firstName } from "@/lib/format";
import { greeting, todayParts } from "@/lib/utils";
import type { User } from "@/server/types";
import { useSettings } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { saveProfile, type MySession, type TwoFactorState } from "../actions";
import { formatPhone, joinedAt, tenurePhrase } from "../data";
import { useAccount, type Identity } from "../store";
import { downloadVcard } from "../vcard";
import { CountUp } from "./count-up";
import { FacePicker, InfoPanel } from "./identity-section";
import { PrefsPanel } from "./prefs-section";
import { SceneSection } from "./scene-section";
import { SecuritySection } from "./security-section";

/*
 * Hesabım — herkesin kendi sayfası. Tepede büyük yuvarlak yüz, etrafında kişinin
 * bilgileri; altında Günce'nin her yerindeki kartlarla bilgiler, güvenlik ve tercihler.
 * Ad, telefon, avatar (ve patronsa unvan) kullanıcı kaydına yazılır; oturumlar ve şifre gerçektir.
 */

export type Trail = { days: number[]; active: number; streak: number; longest: number };

type Props = {
  user: User;
  now: string;
  trail: Trail;
  sessions: MySession[];
  lastLogin: string;
  pwChangedAt: string;
  twoFactor: TwoFactorState;
};

export function AccountView({ user, now, trail, sessions, lastLogin, pwChangedAt, twoFactor }: Props) {
  // Kişisel kayıtlar sayfa açıldıktan sonra okunur (hidrasyon uyuşmazlığı olmasın)
  useEffect(() => {
    void useAccount.persist.rehydrate();
  }, []);

  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const viewOnly = useViewOnly();
  const stored: Identity = { name: user.name, title: user.title, phone: user.phone ?? "" };
  // Kısa bir duraksamadan sonra kullanıcı kaydına yazılır; kabuk (menü, avatarlar) yenilenir
  const { value, set } = useAutosave(
    stored,
    (v) => {
      if (viewOnly.guard()) return;
      void saveProfile({
        name: v.name,
        phone: v.phone,
        ...(user.role === "OWNER" ? { title: v.title } : {}),
      }).then((res) => (res.ok ? router.refresh() : toast(res.error, "info")));
    },
    { valid: (v) => v.name.trim().length > 1 && (!v.phone || /^05\d{9}$/.test(v.phone)) },
  );

  const company = useSettings((s) => s.company.name).trim();
  const [picking, setPicking] = useState(false);
  // Şube adı Ayarlar › Şubeler'den (koda gömülü şube adı yok)
  const city = useSettings((s) => s.branches.find((b) => b.id === user.branchId)?.name) ?? "—";
  const name = value.name.trim() || user.name;
  const tenure = tenurePhrase(user.id, now);
  const since = joinedAt(user.id).slice(0, 4);

  return (
    <div className="space-y-5 pb-8 lg:space-y-6">
      <OrbitHero
        topLeft={<SavedInk />}
        topRight={
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            title="Rehbere eklenecek kartvizit dosyası (.vcf)"
            onClick={() => downloadVcard({ name, title: value.title, email: user.email, phone: value.phone, city }, company)}
          >
            <Download /> <span className="hidden sm:inline">Kartvizitim</span>
          </Button>
        }
        center={<Face name={user.name} open={picking} onToggle={() => setPicking((v) => !v)} />}
        orbit={[<Dot key="a" size={10} />, <Dot key="b" size={6} />, <Dot key="c" size={8} />]}
        title={<h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{name}</h1>}
        subtitle={
          <p className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground">
            {value.title || "Unvan yok"}
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              {ROLE_LABEL[user.role]}
            </span>
          </p>
        }
        left={[
          { icon: MapPin, label: "Şube", value: city },
          { icon: Mail, label: "E-posta", value: user.email },
          { icon: Phone, label: "Telefon", value: <span className="tabular-nums">{formatPhone(value.phone) || "—"}</span> },
        ]}
        right={[
          { icon: ShieldCheck, label: "Rol", value: ROLE_LABEL[user.role] },
          {
            icon: CalendarHeart,
            label: "Ekipte",
            value: (
              <>
                <CountUp value={tenure.n} />. {tenure.unit === "yılın" ? "yıl" : "ay"}
              </>
            ),
            sub: `${since}'ten beri`,
          },
          {
            icon: Flame,
            label: "Rapor serisi",
            accent: trail.streak > 1,
            value: (
              <>
                <CountUp value={trail.streak} /> gün{trail.streak > 1 ? " 🔥" : ""}
              </>
            ),
            sub: `En uzun ${trail.longest} gün`,
          },
        ]}
        below={
          <AnimatePresence initial={false}>
            {picking && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="relative overflow-hidden"
              >
                <div className="mt-6 border-t border-border/70 pt-5">
                  <FacePicker name={user.name} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        }
      />

      {/* İki kart aynı boyda: dipleri hizalı durur */}
      <div className="grid items-stretch gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-7">
          <InfoPanel user={user} city={city} value={value} onChange={set} trail={trail} className="h-full" />
        </div>
        <div className="lg:col-span-5">
          <PrefsPanel userId={user.id} className="h-full" />
        </div>
      </div>

      <SceneSection />

      <SecuritySection
        userId={user.id}
        firstName={firstName(user.name)}
        city={city}
        now={now}
        sessions={sessions}
        lastLogin={lastLogin}
        pwChangedAt={pwChangedAt}
        twoFactor={twoFactor}
        fullName={user.name}
      />

      <Farewell name={firstName(name)} email={user.email} now={now} />
    </div>
  );
}

function Dot({ size }: { size: number }) {
  return <span className="block rounded-full bg-primary/70 ring-2 ring-card" style={{ width: size, height: size }} />;
}

/** Büyük yuvarlak yüz: dokununca avatar rafı açılır */
function Face({ name, open, onToggle }: { name: string; open: boolean; onToggle: () => void }) {
  const id = useAvatarId(name);
  const spec = avatarById(id);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-label={open ? "Avatar seçimini kapat" : "Avatarını değiştir"}
      className="group relative block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4 focus-visible:ring-offset-card"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={id ?? "none"}
          initial={{ opacity: 0, scale: 0.85, rotate: -10 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={{ opacity: 0, scale: 0.9, rotate: 8 }}
          transition={{ type: "spring", stiffness: 260, damping: 20 }}
          className="block size-36 overflow-hidden rounded-full shadow-[0_24px_48px_-20px_rgb(var(--shadow-color)/0.5)] ring-4 ring-card sm:size-40"
        >
          {spec ? (
            <AvatarArt spec={spec} className="size-full transition-transform duration-500 group-hover:scale-105" />
          ) : (
            <Avatar name={name} size="2xl" className="size-full text-5xl" />
          )}
        </motion.span>
      </AnimatePresence>
      <span className="absolute right-1.5 bottom-1.5 grid size-9 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_6px_16px_-6px_var(--primary)] ring-4 ring-card transition-transform group-hover:scale-110">
        <Pencil className="size-4" />
      </span>
    </button>
  );
}

/** Sayfanın sonu: Güni uğurlar, çıkış düğmesi */
function Farewell({ name, email, now }: { name: string; email: string; now: string }) {
  const { signOut, pending } = useSignOut(email);
  const hour = todayParts(new Date(now)).hour;
  const evening = hour >= 18 || hour < 5;
  return (
    <section className="flex flex-col items-center gap-3 pt-6 text-center">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ type: "spring", stiffness: 200, damping: 18 }}
      >
        <Mascot mood={evening ? "sleep" : "wave"} size={76} />
      </motion.div>
      <div>
        <p className="font-display text-xl font-semibold tracking-tight">
          {greeting(new Date(now))}, {name}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {evening ? "Bugünlük bu kadar mı? Güni ışıkları kapatır." : "Mola mı? Kapıyı arkandan kapatırız."}
        </p>
      </div>
      <button
        type="button"
        onClick={signOut}
        disabled={pending}
        className="group mt-1 inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-medium text-destructive ring-1 ring-destructive/30 transition-colors ring-inset hover:bg-destructive hover:text-destructive-foreground disabled:opacity-60"
      >
        <LogOut className="size-4 transition-transform group-hover:translate-x-0.5" />
        {pending ? "Çıkılıyor…" : "Çıkış yap"}
      </button>
    </section>
  );
}
