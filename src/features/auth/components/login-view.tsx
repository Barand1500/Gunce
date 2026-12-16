"use client";

import { AnimatePresence, motion } from "motion/react";
import { CircleCheck, KeyRound, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useIntroReady, useMounted } from "@/components/brand/intro";
import { cn, greeting, todayParts } from "@/lib/utils";
import { ease, fadeUp, stagger } from "@/theme/motion";
import { pendingTwoFactor } from "../actions";
import { rememberEmail, safeBack, useQueryParam } from "../client";
import { useKnownAccounts, type KnownAccount } from "../known-accounts";
import { AuthFrame } from "./auth-frame";
import { CodeForm } from "./code-form";
import { KnownAccounts } from "./known-accounts";
import { PasswordForm } from "./password-form";
import { QuickLogin, type QuickPerson } from "./quick-login";
import { SuccessOverlay } from "./success-overlay";
import { TwoFactorForm } from "./two-factor-form";

type Mode = "password" | "code";

const MODES: { id: Mode; label: string; icon: typeof Mail }[] = [
  { id: "password", label: "Şifre", icon: KeyRound },
  { id: "code", label: "E-posta kodu", icon: Mail },
];

export function LoginView({ quick = [] }: { quick?: QuickPerson[] }) {
  const router = useRouter();
  const ready = useIntroReady();
  const mounted = useMounted();
  // ?e= → e-posta dolu gelir (şifre yenileme / oturum bitti ekranlarından dönüşte)
  const fromUrl = useQueryParam("e");
  const renewed = useQueryParam("yeni") === "1";
  const viaCode = useQueryParam("yontem") === "kod";
  const [picked, setPicked] = useState<Mode>();
  const mode = picked ?? (viaCode ? "code" : "password");
  const [typed, setTyped] = useState<string>();
  const email = typed ?? fromUrl ?? "";
  const [done, setDone] = useState(false);
  // İki adımlı giriş: şifre doğruydu, kod bekleniyor
  const [second, setSecond] = useState<{ email: string; devCode?: string; resendIn?: number } | null>(null);
  const [note, setNote] = useState<string>();
  const resume = useQueryParam("iki") === "1";

  // Oturum bitti ekranından şifreyle gelindiyse bekleyen girişin kod adımı açılır
  useEffect(() => {
    if (!resume) return;
    let live = true;
    void pendingTwoFactor().then((p) => live && p && setSecond(p));
    return () => {
      live = false;
    };
  }, [resume]);
  // Bu cihazda daha önce girenler; e-posta biriyle eşleşiyorsa o kişi "seçili"
  const known = useKnownAccounts();
  const who = known.find((a) => a.email === email.trim().toLocaleLowerCase("tr"));

  const pick = (a: KnownAccount) => {
    setTyped(a.email);
    setPicked("password");
    // Yöntem geçişi bitince şifre alanına odaklan
    setTimeout(
      () => document.querySelector<HTMLInputElement>('input[autocomplete="current-password"]')?.focus(),
      mode === "password" ? 30 : 360,
    );
  };

  const onSuccess = (who = email) => {
    rememberEmail(who);
    setDone(true);
    // Tam yenileme: kabuk yeni oturumun kişisiyle baştan kurulsun
    setTimeout(() => window.location.assign(safeBack(new URLSearchParams(window.location.search).get("geri"))), 1700);
  };

  const hour = mounted ? todayParts().hour : 9;
  const title = second
    ? "Bir adım kaldı."
    : renewed
    ? "Yeni şifre, yeni gün."
    : who
      ? `Tekrar hoş geldin, ${who.name.split(" ")[0]}.`
      : hour >= 5 && hour < 12
        ? "Güne başlayalım."
        : "Tekrar hoş geldin.";

  return (
    <AuthFrame overlay={<AnimatePresence>{done && <SuccessOverlay />}</AnimatePresence>}>
      {ready && (
        <motion.div className="w-full max-w-[400px]" variants={stagger(0.15, 0.08)} initial="hidden" animate="show">
          {second ? (
            <motion.p variants={fadeUp} className="flex items-center gap-1.5 text-sm font-medium text-primary">
              <Mail className="size-4" />
              E-postana bir kod gönderdik
            </motion.p>
          ) : renewed ? (
            <motion.p variants={fadeUp} className="flex items-center gap-1.5 text-sm font-medium text-success">
              <CircleCheck className="size-4" />
              Şifren yenilendi
            </motion.p>
          ) : (
            <motion.p variants={fadeUp} className="text-sm font-medium text-primary">
              {mounted ? greeting() : " "}
            </motion.p>
          )}
          <motion.h1
            variants={fadeUp}
            className="mt-1.5 font-display text-[2.1rem] leading-tight font-semibold tracking-tight lg:text-[2.6rem]"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={title}
                className="block"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                {title}
              </motion.span>
            </AnimatePresence>
          </motion.h1>

          {second ? (
            <motion.div variants={fadeUp} className="mt-7 min-h-[17.5rem]">
              <TwoFactorForm
                key={second.email}
                email={second.email}
                devCode={second.devCode}
                resendIn={second.resendIn}
                onSuccess={() => onSuccess(second.email)}
                onRestart={(message) => {
                  setSecond(null);
                  setPicked("password");
                  setNote(message);
                }}
              />
            </motion.div>
          ) : (
            <>
          {!renewed && (
            <motion.div variants={fadeUp}>
              <KnownAccounts accounts={known} selected={who?.email} onPick={pick} />
            </motion.div>
          )}

          {/* Giriş yöntemi seçici — kayan arka plan */}
          <motion.div
            variants={fadeUp}
            className="mt-7 grid grid-cols-2 rounded-xl border border-border bg-muted/60 p-1"
            role="tablist"
          >
            {MODES.map((m) => (
              <button
                key={m.id}
                role="tab"
                aria-selected={mode === m.id}
                onClick={() => setPicked(m.id)}
                className={cn(
                  "relative flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors",
                  mode === m.id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {mode === m.id && (
                  <motion.span
                    layoutId="mode-pill"
                    className="absolute inset-0 rounded-lg bg-card shadow-soft"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <m.icon className="relative size-4" />
                <span className="relative">{m.label}</span>
              </button>
            ))}
          </motion.div>

          {/* Sabit yükseklik: yöntem değişince başlık ve sekmeler yerinden oynamaz */}
          <motion.div variants={fadeUp} className="mt-6 min-h-[17.5rem]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
                transition={{ duration: 0.28, ease: ease.out }}
              >
                {mode === "password" ? (
                  <PasswordForm
                    email={email}
                    onEmailChange={setTyped}
                    onForgot={() => router.push(`/sifremi-unuttum${email ? `?e=${encodeURIComponent(email)}` : ""}`)}
                    onSuccess={onSuccess}
                    onTwoFactor={(e, devCode) => {
                      setNote(undefined);
                      setSecond({ email: e, devCode });
                    }}
                  />
                ) : (
                  <CodeForm email={email} onEmailChange={setTyped} onSuccess={onSuccess} />
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>
          {note && (
            <p role="alert" className="-mt-2 mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
              {note}
            </p>
          )}
            </>
          )}
          {!second && <QuickLogin people={quick} onSuccess={onSuccess} />}
        </motion.div>
      )}
    </AuthFrame>
  );
}
