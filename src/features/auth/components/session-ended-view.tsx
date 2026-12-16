"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Eye, EyeOff, Lock } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { GunceLogo } from "@/components/brand/gunce-logo";
import { useIntroReady } from "@/components/brand/intro";
import { Mascot } from "@/features/tour/mascot";
import { cn, greeting, TIME_ZONE } from "@/lib/utils";
import { ease } from "@/theme/motion";
import { loginWithPassword } from "../actions";
import { nameFromEmail, rememberEmail, safeBack, useClock, useLastEmail } from "../client";
import { Valley } from "./valley";

/** Yıldızlar: sabit, sayfa her açılışta aynı gökyüzü (rastgele değil → sunucu/istemci uyumlu) */
const STARS = Array.from({ length: 46 }, (_, i) => {
  const r = (n: number) => {
    const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
    // Yuvarlanır: sunucu ve tarayıcı aynı sayıyı yazsın
    return Math.round((x - Math.floor(x)) * 1000) / 1000;
  };
  return {
    x: Math.round(r(1) * 1000) / 10,
    y: Math.round(r(2) * 580) / 10,
    s: Math.round(10 + r(3) * 18) / 10,
    d: 2 + r(4) * 4,
    delay: r(5) * 4,
  };
});

const nightBg = {
  background: "linear-gradient(180deg, var(--night-1) 0%, var(--night-2) 52%, var(--night-3) 100%)",
};
const dawnBg = {
  background:
    "linear-gradient(180deg, var(--sunset-4) 0%, var(--sunset-2) 45%, var(--sunset-1) 78%, var(--sunset-3) 100%)",
};
/** Gece Kapadokya'sı: kayalar kararır, güneş ve balonlar uyur; pencerelerde ışık yanmaya devam eder */
const nightRock = { "--sunset-4": "var(--night-rock)" } as React.CSSProperties;

/**
 * Oturum süresi doldu: kilit ekranı gibi bir gece. Saat, uyuyan Güni, hatırlanan e-posta.
 * Şifre doğru girilince gün doğar, Güni uyanır ve kaldığı sayfaya döner.
 */
export function SessionEndedView() {
  const ready = useIntroReady();
  const now = useClock();
  const email = useLastEmail();
  const name = email ? nameFromEmail(email) : "";
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState("");
  const [reveal, setReveal] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [awake, setAwake] = useState(false);
  const [shake, setShake] = useState(0);
  const [, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const time = now
    ? new Intl.DateTimeFormat("tr-TR", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" }).format(now)
    : "";
  const date = now
    ? new Intl.DateTimeFormat("tr-TR", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long" }).format(
        now,
      )
    : "";

  const submit = () => {
    if (!email) return;
    if (!password) {
      setError("Şifreni yaz");
      setShake((n) => n + 1);
      return;
    }
    setBusy(true);
    startTransition(async () => {
      const res = await loginWithPassword({ email, password, remember: true });
      if (!res.ok) {
        setBusy(false);
        setError(res.fieldErrors?.password ?? res.error ?? "Şifre yanlış");
        setShake((n) => n + 1);
        return;
      }
      setPassword("");
      rememberEmail(email);
      // İki adımlı giriş açık: kod adımı giriş ekranında
      if (res.twoFactor) {
        const back = new URLSearchParams(window.location.search).get("geri");
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- oturumsuz sayfa, tam geçiş
        window.location.assign(`/giris?iki=1&e=${encodeURIComponent(email)}${back ? `&geri=${encodeURIComponent(back)}` : ""}`);
        return;
      }
      setAwake(true);
      setTimeout(() => window.location.assign(safeBack(new URLSearchParams(window.location.search).get("geri"))), 2900);
    });
  };

  return (
    <div className="relative min-h-dvh overflow-hidden" style={{ ...nightBg, color: "var(--night-ink)" }}>
      {/* Gün doğumu katmanı */}
      <motion.div
        aria-hidden
        className="grain pointer-events-none absolute inset-0"
        style={dawnBg}
        initial={false}
        animate={{ opacity: awake ? 1 : 0 }}
        transition={{ duration: 1.6, ease: ease.inOut }}
      />

      {/* Yıldızlar */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        animate={{ opacity: awake ? 0 : 1 }}
        transition={{ duration: 0.9 }}
      >
        {/* Göz kırpma CSS ile: ekran kartında oynar, işlemciyi yormaz */}
        {STARS.map((s, i) => (
          <span
            key={i}
            className="absolute rounded-full"
            style={{
              left: `${s.x}%`,
              top: `${s.y}%`,
              width: s.s,
              height: s.s,
              background: "var(--star)",
              animation: `twinkle ${s.d}s ease-in-out ${s.delay}s infinite backwards`,
            }}
          />
        ))}
      </motion.div>

      {/* Ay */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute top-[17%] right-[7%] size-12 rounded-full sm:top-[9%] sm:right-[9%] sm:size-28"
        style={{
          background: "radial-gradient(circle at 38% 36%, var(--star), var(--moon) 62%)",
          boxShadow: "0 0 60px 18px color-mix(in srgb, var(--moon) 28%, transparent)",
        }}
        initial={{ opacity: 0, y: 30 }}
        animate={awake ? { opacity: 0, y: 140 } : { opacity: 1, y: 0 }}
        transition={{ duration: awake ? 1.4 : 1.6, ease: ease.out }}
      >
        <span
          className="absolute top-[30%] left-[55%] size-[16%] rounded-full opacity-20"
          style={{ background: "var(--night-3)" }}
        />
        <span
          className="absolute top-[58%] left-[30%] size-[11%] rounded-full opacity-15"
          style={{ background: "var(--night-3)" }}
        />
      </motion.div>

      {/* Kapadokya: gece → gündüz */}
      {ready && (
        <>
          <motion.div
            className="pointer-events-none absolute inset-0"
            animate={{ opacity: awake ? 0 : 1 }}
            transition={{ duration: 1.2 }}
          >
            <Valley className="h-[36%]" style={nightRock} night delay={0.2} />
          </motion.div>
          {awake && <Valley className="h-[36%]" delay={0.1} />}
        </>
      )}

      <header className="relative z-10 flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),1.25rem)] sm:px-8 sm:pt-7">
        {ready ? <GunceLogo size={26} tone="light" /> : <div className="h-7" />}
      </header>

      <main className="relative z-10 mx-auto flex min-h-[calc(100dvh-4rem)] max-w-md flex-col items-center px-6 pt-4 pb-[30vh] text-center sm:pt-8">
        {/* Saat (kilit ekranı) */}
        <div className="h-[5.5rem] sm:h-[7rem]">
          {now > 0 && (
            <motion.p
              initial={{ opacity: 0, y: 10, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.9, ease: ease.out }}
              className="font-display text-[5rem] leading-none font-semibold tracking-tighter tabular-nums sm:text-[6.5rem]"
            >
              {time}
            </motion.p>
          )}
        </div>
        <p className="mt-1 h-6 font-serif text-lg italic opacity-75">{date}</p>

        <motion.div
          className="mt-8"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 16, delay: 0.3 }}
        >
          <Mascot mood={awake ? "cheer" : "sleep"} size={104} />
        </motion.div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={awake ? "awake" : "asleep"}
            initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
            transition={{ duration: 0.4, ease: ease.out }}
          >
            <h1 className="mt-4 font-display text-[1.9rem] leading-tight font-semibold tracking-tight sm:text-4xl">
              {awake ? `${greeting()}${name ? `, ${name}` : ""}!` : "Oturumun uykuya daldı."}
            </h1>
            <p className="mt-2.5 font-serif text-[1.05rem] leading-relaxed italic opacity-75">
              {awake
                ? "Güni uyandı. Kaldığın yere dönüyoruz…"
                : "Uzun süre ses çıkmayınca güvenlik için çıkış yaptık. Kaldığın yer seni bekliyor."}
            </p>
          </motion.div>
        </AnimatePresence>

        {!awake && (
          <div className="mt-8 w-full">
            {email ? (
              <>
                <p className="mb-3 text-sm opacity-70">
                  <span className="font-medium opacity-100">{email}</span>
                </p>
                <AnimatePresence mode="wait" initial={false}>
                  {asking ? (
                    <motion.form
                      key="pw"
                      noValidate
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        submit();
                      }}
                    >
                      <motion.div
                        key={shake}
                        animate={shake ? { x: [0, -10, 9, -6, 4, 0] } : undefined}
                        transition={{ duration: 0.45 }}
                        className={cn(
                          "flex h-13 items-center rounded-full border pr-1.5 pl-5 backdrop-blur-sm transition-colors",
                          error ? "border-[var(--sunset-1)]" : "border-white/15 focus-within:border-white/40",
                        )}
                        style={{ background: "rgb(255 255 255 / 0.07)" }}
                      >
                        <Lock className="size-4 shrink-0 opacity-60" />
                        <input
                          ref={inputRef}
                          autoFocus
                          type={reveal ? "text" : "password"}
                          autoComplete="current-password"
                          aria-label="Şifre"
                          placeholder="Şifren"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (error) setError(undefined);
                          }}
                          className="h-full min-w-0 flex-1 bg-transparent px-3 text-[0.95rem] outline-none placeholder:text-current placeholder:opacity-40"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setReveal((v) => !v);
                            inputRef.current?.focus();
                          }}
                          aria-label={reveal ? "Şifreyi gizle" : "Şifreyi göster"}
                          className="grid size-10 place-items-center rounded-full opacity-60 transition hover:opacity-100"
                        >
                          {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                        <button
                          type="submit"
                          disabled={busy}
                          aria-label="Giriş yap"
                          className="grid size-10 place-items-center rounded-full transition hover:scale-105 disabled:opacity-80"
                          style={{ background: "var(--night-ink)", color: "var(--night-2)" }}
                        >
                          {busy ? (
                            <motion.span
                              className="size-4 rounded-full border-2 border-current border-t-transparent"
                              animate={{ rotate: 360 }}
                              transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                            />
                          ) : (
                            <ArrowRight className="size-4" />
                          )}
                        </button>
                      </motion.div>
                      <p className="mt-2 h-5 text-sm" style={{ color: "var(--sunset-3)" }}>
                        {error}
                      </p>
                    </motion.form>
                  ) : (
                    <motion.button
                      key="wake"
                      type="button"
                      onClick={() => setAsking(true)}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ delay: 0.5 }}
                      className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full text-[0.95rem] font-semibold shadow-[0_14px_40px_-14px_var(--moon)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                      style={{ background: "var(--night-ink)", color: "var(--night-2)" }}
                    >
                      Tekrar giriş yap
                    </motion.button>
                  )}
                </AnimatePresence>
                <div className="mt-4 flex items-center justify-center gap-4 text-sm opacity-70">
                  <Link
                    href={`/sifremi-unuttum?e=${encodeURIComponent(email)}`}
                    className="hover:underline hover:opacity-100"
                  >
                    Şifremi unuttum
                  </Link>
                  <span aria-hidden>·</span>
                  <Link href="/giris" className="hover:underline hover:opacity-100">
                    {name ? `${name} değilim` : "Başka hesap"}
                  </Link>
                </div>
              </>
            ) : (
              <Link
                href="/giris"
                className="inline-flex h-13 w-full items-center justify-center rounded-full text-[0.95rem] font-semibold transition-transform hover:-translate-y-0.5"
                style={{ background: "var(--night-ink)", color: "var(--night-2)" }}
              >
                Tekrar giriş yap
              </Link>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
