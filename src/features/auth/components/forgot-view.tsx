"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Mail, MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useIntroReady } from "@/components/brand/intro";
import { Field } from "@/components/ui/input";
import { OtpInput } from "@/components/ui/otp-input";
import { DevCodeHint } from "./dev-code-hint";
import { Mascot } from "@/features/tour/mascot";
import { cn } from "@/lib/utils";
import { ease } from "@/theme/motion";
import { requestPasswordReset, resetPassword, verifyResetCode } from "../actions";
import { useQueryParam } from "../client";
import { passwordOk } from "../password";
import { AuthFrame } from "./auth-frame";
import { PasswordMaker } from "./password-maker";
import { SubmitButton, type SubmitState } from "./submit-button";

type Step = "email" | "code" | "password" | "done";
const ORDER: Step[] = ["email", "code", "password", "done"];
const RESEND_SECONDS = 60;

const COPY: Record<Step, { title: string; text: (email: string) => React.ReactNode }> = {
  email: {
    title: "Şifreni mi unuttun?",
    text: () => "Olur böyle şeyler. E-postanı yaz, sana 6 haneli bir kod gönderelim.",
  },
  code: {
    title: "Kodu gir.",
    text: (email) => (
      <>
        <span className="font-medium text-foreground">{email}</span> adresine gönderdik. Gelen kutunda yoksa
        istenmeyenlere bir bak.
      </>
    ),
  },
  password: {
    title: "Yeni bir şifre seç.",
    text: () => "Balonu ne kadar yükseltirsen şifren o kadar sağlam olur.",
  },
  done: { title: "Şifren yenilendi.", text: () => "Diğer cihazlardaki oturumların güvenlik için kapatıldı." },
};

/** Şifremi unuttum: e-posta → 6 haneli kod → yeni şifre → girişe dönüş (e-posta dolu gelir). */
export function ForgotView() {
  const router = useRouter();
  const ready = useIntroReady();
  const fromUrl = useQueryParam("e");
  const [typed, setTyped] = useState<string>();
  const email = typed ?? fromUrl ?? "";
  const [step, setStep] = useState<Step>("email");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [shake, setShake] = useState(0);
  const [state, setState] = useState<SubmitState>("idle");
  const [left, setLeft] = useState(0);
  const [devCode, setDevCode] = useState<string>();
  const [, startTransition] = useTransition();
  const index = ORDER.indexOf(step);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const go = (s: Step) => {
    setError(undefined);
    setState("idle");
    setStep(s);
  };

  const send = () => {
    setState("loading");
    startTransition(async () => {
      const res = await requestPasswordReset({ email });
      if (!res.ok) {
        setState("idle");
        return setError(res.fieldErrors?.email ?? res.error);
      }
      setCode("");
      setDevCode(res.devCode);
      setLeft(RESEND_SECONDS);
      go("code");
    });
  };

  const verify = (value = code) => {
    setState("loading");
    startTransition(async () => {
      const res = await verifyResetCode({ email, code: value });
      if (res.ok) return go("password");
      setState("idle");
      setError(res.fieldErrors?.code ?? res.error);
      setShake((n) => n + 1);
      setCode("");
    });
  };

  const save = () => {
    if (!passwordOk(password)) {
      setError("Balonu biraz daha yükselt: kurallardan en az üçü");
      return;
    }
    setState("loading");
    startTransition(async () => {
      const res = await resetPassword({ email, code, password });
      if (!res.ok) {
        setState("idle");
        return setError(res.fieldErrors?.password ?? res.fieldErrors?.code ?? res.error);
      }
      setState("success");
      setPassword("");
      setTimeout(() => go("done"), 600);
    });
  };

  const backToLogin = `/giris${email ? `?e=${encodeURIComponent(email)}` : ""}`;

  return (
    <AuthFrame>
      {ready && (
        <motion.div
          className="w-full max-w-[400px]"
          initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.6, ease: ease.out }}
        >
          <div className="flex items-center justify-between">
            <Link
              href={backToLogin}
              className="-ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-4" />
              Girişe dön
            </Link>
            {/* Adımlar: üç ince çizgi dolar */}
            <div className="flex items-center gap-1.5" aria-label={`Adım ${Math.min(index + 1, 3)} / 3`}>
              {[0, 1, 2].map((i) => (
                <span key={i} className="relative h-1 w-7 overflow-hidden rounded-full bg-muted">
                  <motion.span
                    className={cn("absolute inset-0 rounded-full", step === "done" ? "bg-success" : "bg-primary")}
                    initial={false}
                    animate={{ scaleX: i <= index ? 1 : 0 }}
                    style={{ originX: 0 }}
                    transition={{ duration: 0.5, ease: ease.out }}
                  />
                </span>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 28, filter: "blur(4px)" }}
              animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, x: -28, filter: "blur(4px)" }}
              transition={{ duration: 0.32, ease: ease.out }}
              className="mt-8"
            >
              {step === "done" && (
                <motion.div
                  initial={{ scale: 0.5, y: 20, opacity: 0 }}
                  animate={{ scale: 1, y: 0, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 15, delay: 0.05 }}
                  className="mb-4 -ml-2"
                >
                  <Mascot mood="cheer" size={92} />
                </motion.div>
              )}
              <p className={cn("text-sm font-medium", step === "done" ? "text-success" : "text-primary")}>
                {step === "done" ? "Tamamdır" : "Şifre yenileme"}
              </p>
              <h1 className="mt-1.5 font-display text-[2.1rem] leading-tight font-semibold tracking-tight lg:text-[2.6rem]">
                {COPY[step].title}
              </h1>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-muted-foreground">{COPY[step].text(email)}</p>

              <div className="mt-7">
                {step === "email" && (
                  <form
                    noValidate
                    className="space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      send();
                    }}
                  >
                    <Field
                      label="E-posta"
                      type="email"
                      icon={Mail}
                      autoComplete="email"
                      autoFocus
                      value={email}
                      onChange={(e) => {
                        setTyped(e.target.value);
                        if (error) setError(undefined);
                      }}
                      error={error}
                    />
                    <SubmitButton state={state}>Kod gönder</SubmitButton>
                  </form>
                )}

                {step === "code" && (
                  <form
                    noValidate
                    className="space-y-5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      verify();
                    }}
                  >
                    <motion.div
                      className="flex items-center gap-2 text-sm text-muted-foreground"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      <motion.span
                        initial={{ rotate: -14, scale: 0.7 }}
                        animate={{ rotate: 0, scale: 1 }}
                        transition={{ type: "spring", stiffness: 300, damping: 12 }}
                        className="text-primary"
                      >
                        <MailCheck className="size-4" />
                      </motion.span>
                      Kod yolda
                      <button type="button" onClick={() => go("email")} className="ml-auto font-medium text-primary hover:underline">
                        E-postayı değiştir
                      </button>
                    </motion.div>
                    <DevCodeHint
                      code={devCode}
                      onFill={(c) => {
                        setCode(c);
                        verify(c);
                      }}
                    />
                    <div key={shake}>
                      <OtpInput
                        value={code}
                        onChange={(v) => {
                          setCode(v);
                          if (error) setError(undefined);
                        }}
                        onComplete={(v) => verify(v)}
                        error={!!error && shake > 0}
                        disabled={state !== "idle"}
                      />
                    </div>
                    {error && <p className="-mt-2 text-center text-xs font-medium text-destructive">{error}</p>}
                    <SubmitButton state={state}>Doğrula</SubmitButton>
                    <div className="text-center text-sm">
                      {left > 0 ? (
                        <span className="font-mono text-muted-foreground tabular-nums">
                          Yeni kod {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
                        </span>
                      ) : (
                        <button type="button" onClick={send} className="font-medium text-primary hover:underline">
                          Kodu tekrar gönder
                        </button>
                      )}
                    </div>
                  </form>
                )}

                {step === "password" && (
                  <form
                    noValidate
                    className="space-y-5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      save();
                    }}
                  >
                    <PasswordMaker
                      autoFocus
                      value={password}
                      onChange={(v) => {
                        setPassword(v);
                        if (error) setError(undefined);
                      }}
                      error={error}
                    />
                    <SubmitButton state={state}>Şifreyi kaydet</SubmitButton>
                  </form>
                )}

                {step === "done" && (
                  <SubmitButton
                    state="idle"
                    type="button"
                    onClick={() => router.push(`/giris?yeni=1${email ? `&e=${encodeURIComponent(email)}` : ""}`)}
                  >
                    Yeni şifremle giriş yap
                  </SubmitButton>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}
    </AuthFrame>
  );
}
