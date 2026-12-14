"use client";

import { AnimatePresence, motion } from "motion/react";
import { KeyRound, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useIntroReady, useMounted } from "@/components/brand/intro";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn, greeting, todayParts } from "@/lib/utils";
import { ease, fadeUp, stagger } from "@/theme/motion";
import { CodeForm } from "./code-form";
import { DesktopHero, MobileHero } from "./auth-hero";
import { PasswordForm } from "./password-form";
import { SuccessOverlay } from "./success-overlay";

type Mode = "password" | "code";

const MODES: { id: Mode; label: string; icon: typeof Mail }[] = [
  { id: "password", label: "Şifre", icon: KeyRound },
  { id: "code", label: "E-posta kodu", icon: Mail },
];

export function LoginView() {
  const router = useRouter();
  const ready = useIntroReady();
  const mounted = useMounted();
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  const onSuccess = () => {
    setDone(true);
    setTimeout(() => router.push("/panel"), 1700);
  };

  const hour = mounted ? todayParts().hour : 9;
  const title = hour >= 5 && hour < 12 ? "Güne başlayalım." : "Tekrar hoş geldin.";

  return (
    <div className="relative min-h-dvh lg:grid lg:grid-cols-[1.08fr_1fr] lg:gap-3 lg:p-3">
      <DesktopHero />
      <MobileHero />

      {/* Form alanı — mobilde alttan yükselen kart */}
      <main
        className={cn(
          "relative z-10 -mt-8 flex min-h-[calc(56dvh+2rem)] flex-col rounded-t-[2rem] bg-background px-6 pt-8 pb-[max(env(safe-area-inset-bottom),1.5rem)]",
          "shadow-[0_-20px_40px_-20px_rgb(var(--shadow-color)/0.25)]",
          "lg:mt-0 lg:min-h-0 lg:rounded-none lg:bg-transparent lg:px-10 lg:py-6 lg:shadow-none",
        )}
      >
        <div className="hidden justify-end lg:flex">
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-start justify-center lg:items-center">
          {ready && (
            <motion.div
              className="w-full max-w-[400px]"
              variants={stagger(0.15, 0.08)}
              initial="hidden"
              animate="show"
            >
              <motion.p variants={fadeUp} className="text-sm font-medium text-primary">
                {mounted ? greeting() : " "}
              </motion.p>
              <motion.h1
                variants={fadeUp}
                className="mt-1.5 font-display text-[2.1rem] leading-tight font-semibold tracking-tight lg:text-[2.6rem]"
              >
                {title}
              </motion.h1>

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
                    onClick={() => setMode(m.id)}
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
                        onEmailChange={setEmail}
                        onForgot={() => setMode("code")}
                        onSuccess={onSuccess}
                      />
                    ) : (
                      <CodeForm email={email} onEmailChange={setEmail} onSuccess={onSuccess} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </motion.div>
          )}
        </div>

        <p className="pt-8 text-center font-mono text-[11px] tracking-wider text-muted-foreground/70 uppercase">
          GÜZEL Teknoloji
        </p>
      </main>

      <AnimatePresence>{done && <SuccessOverlay />}</AnimatePresence>
    </div>
  );
}
