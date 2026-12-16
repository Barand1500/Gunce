"use client";

import { AnimatePresence, motion } from "motion/react";
import { Mail, MailCheck } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { Field } from "@/components/ui/input";
import { OtpInput } from "@/components/ui/otp-input";
import { DevCodeHint } from "./dev-code-hint";
import { ease } from "@/theme/motion";
import { sendLoginCode, verifyLoginCode } from "../actions";
import { SubmitButton, type SubmitState } from "./submit-button";

const RESEND_SECONDS = 60;

/** E-posta kodu ile hızlı giriş: 1) e-posta → 2) 6 haneli kod. */
export function CodeForm({
  email,
  onEmailChange,
  onSuccess,
}: {
  email: string;
  onEmailChange: (v: string) => void;
  onSuccess: () => void;
}) {
  const [step, setStep] = useState<"email" | "verify">("email");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [shake, setShake] = useState(0);
  const [state, setState] = useState<SubmitState>("idle");
  const [left, setLeft] = useState(0);
  const [devCode, setDevCode] = useState<string>();
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const send = () => {
    setState("loading");
    startTransition(async () => {
      const res = await sendLoginCode({ email });
      setState("idle");
      if (!res.ok) return setError(res.fieldErrors?.email ?? res.error);
      setDevCode(res.devCode);
      setError(undefined);
      setCode("");
      setStep("verify");
      setLeft(RESEND_SECONDS);
    });
  };

  const verify = (value = code) => {
    setState("loading");
    startTransition(async () => {
      const res = await verifyLoginCode({ email, code: value });
      if (res.ok) {
        setState("success");
        setTimeout(onSuccess, 650);
      } else {
        setState("idle");
        setError(res.fieldErrors?.code ?? res.error);
        setShake((n) => n + 1);
        setCode("");
      }
    });
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === "email" ? (
        <motion.form
          key="email"
          noValidate
          className="space-y-4"
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.3, ease: ease.out }}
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
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            error={error}
          />
          <SubmitButton state={state}>Kod gönder</SubmitButton>
        </motion.form>
      ) : (
        <motion.form
          key="verify"
          noValidate
          className="space-y-5"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.3, ease: ease.out }}
          onSubmit={(e) => {
            e.preventDefault();
            verify();
          }}
        >
          <div className="flex items-center gap-3 rounded-xl border border-border bg-card/70 p-3">
            <motion.span
              className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/12 text-primary"
              initial={{ rotate: -12, scale: 0.8 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 12 }}
            >
              <MailCheck className="size-5" />
            </motion.span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{email}</p>
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setError(undefined);
                }}
                className="text-xs font-medium text-primary hover:underline"
              >
                Değiştir
              </button>
            </div>
          </div>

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
                {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
              </span>
            ) : (
              <button type="button" onClick={send} className="font-medium text-primary hover:underline">
                Tekrar gönder
              </button>
            )}
          </div>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
