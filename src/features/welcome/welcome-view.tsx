"use client";

import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AvatarArt } from "@/components/avatars/avatar-art";
import { ANIMAL_AVATARS, DEV_AVATARS, FORMAL_AVATARS, HUMAN_AVATARS, avatarById } from "@/components/avatars/presets";
import { GunceLogo } from "@/components/brand/gunce-logo";
import { useIntroReady, useMounted } from "@/components/brand/intro";
import { Button } from "@/components/ui/button";
import { saveProfile } from "@/features/account/actions";
import { welcomeNext } from "@/features/handbook/actions";
import { nameFromEmail, useLastEmail, useWelcomePerson } from "@/features/auth/client";
import { Valley } from "@/features/auth/components/valley";
import { Mascot, type Mood } from "@/features/tour/mascot";
import { TOUR_DONE_KEY } from "@/features/tour/store";
import { cn } from "@/lib/utils";
import { useProfile } from "@/stores/profile";
import { ease } from "@/theme/motion";

/** Karşılama bir kez tamamlanınca yazılır. */
export const WELCOME_DONE_KEY = "gunce-welcome-done";
/** Masaüstü bildirim tercihi ("1" / "0"). TODO(Aşama 1): kullanıcı tercihlerine yazılacak. */
const NOTIFY_KEY = "gunce-notify-desktop";

const STEPS = ["merhaba", "yuz", "goz", "haber", "hazir"] as const;
type Step = (typeof STEPS)[number];
const MOOD: Record<Step, Mood> = { merhaba: "wave", yuz: "happy", goz: "wink", haber: "talk", hazir: "cheer" };

const SHELVES = [
  { id: "insan", label: "İnsanlar", items: HUMAN_AVATARS },
  { id: "yazilim", label: "Yazılımcılar", items: DEV_AVATARS },
  { id: "hayvan", label: "Hayvanlar", items: ANIMAL_AVATARS },
  { id: "resmi", label: "Resmî", items: FORMAL_AVATARS },
];

/**
 * İlk giriş karşılaması: Güni kendini tanıtır, üç küçük soru sorar (yüz, tema, bildirim),
 * sonunda Günce'de kısa bir tur önerir. Her adım tek dokunuş.
 */
export function WelcomeView() {
  const router = useRouter();
  const ready = useIntroReady();
  const mounted = useMounted();
  const person = useWelcomePerson();
  const lastEmail = useLastEmail();
  const fullName = person?.name ?? (lastEmail ? nameFromEmail(lastEmail) : "");
  const first = fullName.split(" ")[0] ?? "";
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const [mood, setMood] = useState<Mood>();
  const next = () => {
    setMood(undefined);
    setI((n) => Math.min(n + 1, STEPS.length - 1));
  };

  // Avatar seçimi profil deposuna yazılır (AppShell dışında olduğumuz için burada okunur)
  useEffect(() => {
    void useProfile.persist.rehydrate();
  }, []);

  const finish = async (tour: boolean) => {
    try {
      localStorage.setItem(WELCOME_DONE_KEY, "1");
      if (tour) localStorage.removeItem(TOUR_DONE_KEY);
      else localStorage.setItem(TOUR_DONE_KEY, "1");
    } catch {}
    // Rehber panelde anlatılır; rehber istemeyen, el kitabındaki yeni gelen rotasına geçer (bitmemişse)
    router.push(tour ? "/panel" : await welcomeNext().catch(() => "/panel"));
  };

  return (
    <div className="relative min-h-dvh overflow-hidden bg-background">
      {/* Sabah ışığı */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-56 left-1/2 size-[52rem] -translate-x-1/2 rounded-full opacity-30 blur-3xl dark:opacity-20"
        style={{ background: "radial-gradient(circle, var(--sunset-1), transparent 62%)" }}
      />

      <AnimatePresence>
        {ready && step === "hazir" && (
          <motion.div
            key="valley"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Valley className="h-full" delay={0.1} />
          </motion.div>
        )}
      </AnimatePresence>

      <header className="relative z-10 mx-auto flex max-w-5xl items-center justify-between px-5 pt-[max(env(safe-area-inset-top),1.25rem)] sm:px-8 sm:pt-7">
        {ready ? <GunceLogo size={26} animated /> : <div className="h-7" />}
        <div className="flex items-center gap-1.5" aria-label={`Adım ${i + 1} / ${STEPS.length}`}>
          {STEPS.map((s, k) => (
            <span key={s} className="relative h-1.5 w-1.5">
              <span className={cn("absolute inset-0 rounded-full", k < i ? "bg-primary/50" : "bg-border")} />
              {k === i && (
                <motion.span
                  layoutId="welcome-dot"
                  className="absolute -inset-x-1.5 inset-y-0 rounded-full bg-primary"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setI(STEPS.length - 1)}
          className={cn(
            "text-sm font-medium text-muted-foreground transition-opacity hover:text-foreground",
            step === "hazir" && "pointer-events-none opacity-0",
          )}
        >
          Atla
        </button>
      </header>

      {ready && (
        <main className="relative z-10 mx-auto grid max-w-4xl items-center gap-6 px-6 pt-10 pb-[34vh] sm:pt-16 lg:grid-cols-[13rem_1fr] lg:gap-12 lg:pt-24">
          {/* Güni */}
          <motion.div
            className="flex justify-center lg:justify-end"
            initial={{ scale: 0.4, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 180, damping: 14, delay: 0.1 }}
          >
            <span className="lg:hidden">
              <Mascot mood={mood ?? MOOD[step]} size={104} />
            </span>
            <span className="hidden lg:block">
              <Mascot mood={mood ?? MOOD[step]} size={184} />
            </span>
          </motion.div>

          <AnimatePresence mode="wait">
            <motion.section
              key={step}
              className="min-w-0 text-center lg:text-left"
              initial={{ opacity: 0, x: 30, filter: "blur(6px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: -30, filter: "blur(6px)" }}
              transition={{ duration: 0.4, ease: ease.out }}
            >
              {step === "merhaba" && (
                <Hello first={first} sub={person?.title ? `${person.branch ?? ""} · ${person.title}` : undefined} onNext={next} />
              )}
              {step === "yuz" && <Face fullName={fullName} onNext={next} onPick={() => setMood("cheer")} />}
              {step === "goz" && mounted && <Eyes onNext={next} />}
              {step === "haber" && <News onNext={next} onMood={setMood} />}
              {step === "hazir" && <Ready first={first} onFinish={finish} />}
            </motion.section>
          </AnimatePresence>
        </main>
      )}
    </div>
  );
}

/* ── Adımlar ─────────────────────────────────────────────────────── */

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-semibold text-primary">{children}</p>;
}
function Title({ children }: { children: React.ReactNode }) {
  return (
    <h1 className="mt-3 font-display text-[2.2rem] leading-[1.05] font-semibold tracking-tight sm:text-5xl">{children}</h1>
  );
}
function Text({ children }: { children: React.ReactNode }) {
  return (
    <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-muted-foreground lg:mx-0">{children}</p>
  );
}
const actions = "mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start";

function Hello({ first, sub, onNext }: { first: string; sub?: string; onNext: () => void }) {
  return (
    <>
      <Eyebrow>Günce’ye hoş geldin</Eyebrow>
      <Title>
        Merhaba{first ? <> {first}</> : null}!{" "}
        <motion.span
          className="inline-block origin-[70%_80%]"
          animate={{ rotate: [0, 18, -8, 18, 0] }}
          transition={{ duration: 1.4, delay: 0.6 }}
        >
          👋
        </motion.span>
      </Title>
      {sub && <p className="mt-3 text-sm font-medium text-muted-foreground">{sub}</p>}
      <Text>Ben Güni. Günce’de yolunu bulmana yardım edeceğim. Üç küçük soru soracağım, bir dakika bile sürmez.</Text>
      <div className={actions}>
        <Button size="lg" className="rounded-full px-7" onClick={onNext} autoFocus>
          Başlayalım
        </Button>
      </div>
    </>
  );
}

function Face({ fullName, onNext, onPick }: { fullName: string; onNext: () => void; onPick: () => void }) {
  const key = fullName || "Ben";
  const chosen = useProfile((s) => s.avatars[key]);
  const setAvatar = useProfile((s) => s.setAvatar);
  const [shelf, setShelf] = useState("insan");
  const spec = avatarById(chosen);
  const items = SHELVES.find((s) => s.id === shelf)!.items;

  return (
    <>
      <Eyebrow>1 / 3 · Yüzün</Eyebrow>
      <Title>Ekip seni hangi yüzle görsün?</Title>

      <div className="mt-7 flex flex-col items-center gap-5 sm:flex-row lg:items-center">
        <div className="relative size-24 shrink-0">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={chosen ?? "none"}
              initial={{ opacity: 0, scale: 0.6, rotate: -10 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
              className="size-full overflow-hidden rounded-full"
            >
              {spec ? (
                <AvatarArt spec={spec} className="size-full" />
              ) : (
                <span className="grid size-full place-items-center rounded-full border-2 border-dashed border-border font-display text-3xl text-muted-foreground">
                  ?
                </span>
              )}
            </motion.div>
          </AnimatePresence>
          <span aria-hidden className="pointer-events-none absolute -inset-1.5 rounded-full border border-border" />
        </div>
        <p className="text-[0.95rem] text-muted-foreground">
          {spec ? (
            <>
              bugün <span className="font-medium text-foreground">“{spec.name}”</span> gibi görünüyorsun.
            </>
          ) : (
            "Birini seç; istediğin zaman değiştirebilirsin."
          )}
        </p>
      </div>

      <div className="mt-6 flex justify-center gap-5 lg:justify-start" role="tablist" aria-label="Avatar grupları">
        {SHELVES.map((s) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={shelf === s.id}
            onClick={() => setShelf(s.id)}
            className={cn(
              "relative pb-1 text-sm font-medium transition-colors",
              shelf === s.id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s.label}
            {shelf === s.id && (
              <motion.span layoutId="welcome-shelf" className="absolute inset-x-0 -bottom-px h-px bg-foreground" />
            )}
          </button>
        ))}
      </div>
      {/* Telefonda yana kayar; geniş ekranda satıra sığmayan avatarlar alta geçer (halka kesilmesin diye iç boşluk) */}
      <div className="-mx-6 mt-3 flex scrollbar-none gap-3 overflow-x-auto px-6 pt-2 pb-3 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-1">
        {items.map((a, k) => {
          const on = a.id === chosen;
          return (
            <motion.button
              key={a.id}
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: k * 0.03, duration: 0.25 }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                setAvatar(key, a.id);
                // Kullanıcı kaydına da yaz: ekip seni her cihazda bu yüzle görsün
                void saveProfile({ avatar: a.id });
                onPick();
              }}
              aria-label={a.name}
              aria-pressed={on}
              className={cn(
                "block size-14 shrink-0 overflow-hidden rounded-full transition-shadow",
                on ? "ring-2 ring-foreground ring-offset-[3px] ring-offset-background" : "opacity-85 ring-1 ring-border hover:opacity-100",
              )}
            >
              <AvatarArt spec={a} className="size-full" />
            </motion.button>
          );
        })}
      </div>

      <div className={actions}>
        <Button size="lg" className="rounded-full px-7" onClick={onNext} disabled={!spec}>
          Bu benim
        </Button>
        <Button size="lg" variant="ghost" className="rounded-full" onClick={onNext}>
          Sonra seçerim
        </Button>
      </div>
    </>
  );
}

function Eyes({ onNext }: { onNext: () => void }) {
  const { theme, setTheme } = useTheme();
  const options = [
    { id: "light", label: "Gündüz", sky: "linear-gradient(160deg, var(--sky-day-1), var(--sky-day-2))" },
    { id: "dark", label: "Gece", sky: "linear-gradient(160deg, var(--sky-night-1), var(--sky-night-2))" },
  ] as const;

  return (
    <>
      <Eyebrow>2 / 3 · Gözün</Eyebrow>
      <Title>Gündüz mü, gece mi?</Title>
      <Text>Günce ikisinde de güzel. Sonra sağ üstteki küçük pencereden istediğin an değiştirebilirsin.</Text>

      <div className="mx-auto mt-7 grid max-w-md grid-cols-2 gap-4 lg:mx-0">
        {options.map((o) => {
          const on = theme === o.id;
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => setTheme(o.id)}
              aria-pressed={on}
              className="group text-left"
            >
              <span
                className={cn(
                  "relative block h-28 overflow-hidden rounded-2xl transition-[box-shadow,transform] duration-300 group-hover:-translate-y-0.5",
                  on ? "ring-2 ring-foreground ring-offset-[3px] ring-offset-background" : "ring-1 ring-border",
                )}
                style={{ background: o.sky }}
              >
                {o.id === "light" ? (
                  <motion.span
                    className="absolute top-5 right-6 size-10 rounded-full"
                    style={{ background: "var(--sun)", boxShadow: "0 0 30px 6px color-mix(in srgb, var(--sun) 45%, transparent)" }}
                    animate={on ? { y: [6, 0], scale: [0.9, 1] } : { y: 0 }}
                  />
                ) : (
                  <>
                    <motion.span
                      className="absolute top-5 right-6 size-9 rounded-full"
                      style={{ background: "var(--moon)", boxShadow: "0 0 26px 4px color-mix(in srgb, var(--moon) 35%, transparent)" }}
                      animate={on ? { y: [6, 0], scale: [0.9, 1] } : { y: 0 }}
                    />
                    {[
                      [18, 22],
                      [34, 52],
                      [52, 28],
                      [26, 70],
                    ].map(([x, y], k) => (
                      <motion.span
                        key={k}
                        className="absolute size-[3px] rounded-full bg-white"
                        style={{ left: `${x}%`, top: `${y}%` }}
                        animate={{ opacity: [0.3, 1, 0.3] }}
                        transition={{ duration: 2 + k * 0.5, repeat: Infinity }}
                      />
                    ))}
                  </>
                )}
                {/* ufuk */}
                <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-7 w-full" aria-hidden>
                  <path
                    d="M0 20 V12 Q12 6 22 11 T46 9 T70 12 T100 8 V20Z"
                    fill={o.id === "light" ? "var(--sunset-2)" : "var(--night-rock)"}
                    opacity="0.8"
                  />
                </svg>
              </span>
              <span className={cn("mt-2 block text-[0.95rem] font-medium", on ? "text-foreground" : "text-muted-foreground")}>
                {o.label}
              </span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => setTheme("system")}
        className={cn(
          "mt-3 text-sm transition-colors",
          theme === "system" ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {theme === "system" ? "✓ Cihazıma uyuyor" : "Cihazıma uysun"}
      </button>

      <div className={actions}>
        <Button size="lg" className="rounded-full px-7" onClick={onNext}>
          Devam
        </Button>
      </div>
    </>
  );
}

function News({ onNext, onMood }: { onNext: () => void; onMood: (m: Mood) => void }) {
  const [answer, setAnswer] = useState<"granted" | "denied" | "later">();

  const done = (a: NonNullable<typeof answer>) => {
    setAnswer(a);
    onMood(a === "granted" ? "cheer" : a === "denied" ? "think" : "relax");
    try {
      localStorage.setItem(NOTIFY_KEY, a === "granted" ? "1" : "0");
    } catch {}
    setTimeout(onNext, 1600);
  };

  const ask = async () => {
    if (!("Notification" in window)) return done("denied");
    try {
      const p = await Notification.requestPermission();
      done(p === "granted" ? "granted" : "denied");
    } catch {
      done("denied");
    }
  };

  return (
    <>
      <Eyebrow>3 / 3 · Haberler</Eyebrow>
      <Title>Bir şey olunca haber vereyim mi?</Title>
      <Text>
        Sana görev atandığında, toplantı başlarken ya da biri sana yazınca küçük bir not bırakırım. Odak modundayken
        susarım, söz.
      </Text>

      <AnimatePresence mode="wait" initial={false}>
        {answer ? (
          <motion.p
            key="answer"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 text-lg font-medium"
          >
            {answer === "granted"
              ? "Anlaştık! Haber vereceğim. 🔔"
              : answer === "denied"
                ? "Tarayıcı izin vermedi, sorun değil. Bildirimleri Günce’nin içinde gösteririm."
                : "Peki, sessiz kalırım. Fikrin değişirse Ayarlar’da."}
          </motion.p>
        ) : (
          <motion.div key="ask" className={actions} exit={{ opacity: 0, y: -6 }}>
            <Button size="lg" className="rounded-full px-7" onClick={() => void ask()}>
              Evet, haber ver
            </Button>
            <Button size="lg" variant="ghost" className="rounded-full" onClick={() => done("later")}>
              Şimdilik kalsın
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Ready({ first, onFinish }: { first: string; onFinish: (tour: boolean) => void }) {
  return (
    <>
      <Eyebrow>Hazırsın</Eyebrow>
      <Title>Hepsi bu kadar{first ? `, ${first}` : ""}!</Title>
      <Text>İstersen seni kısa bir tura çıkarayım: neyin nerede olduğunu bir dakikada gösteririm. İstediğin an çıkabilirsin.</Text>
      <div className={actions}>
        <Button size="lg" className="rounded-full px-7" onClick={() => onFinish(true)} autoFocus>
          Gezelim
        </Button>
        <Button size="lg" variant="ghost" className="rounded-full" onClick={() => onFinish(false)}>
          Kendim keşfederim
        </Button>
      </div>
    </>
  );
}
