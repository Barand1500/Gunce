"use client";

import { motion } from "motion/react";
import { Check, ShieldCheck } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { OtpInput } from "@/components/ui/otp-input";
import { cn } from "@/lib/utils";
import { cancelTwoFactor, resendTwoFactor, verifyTwoFactor } from "../actions";
import { DevCodeHint } from "./dev-code-hint";
import { SubmitButton, type SubmitState } from "./submit-button";

/**
 * İki adımlı girişin ikinci adımı: şifre doğruydu, e-postaya 6 haneli kod gitti.
 * Kod doğrulanınca oturum açılır. "Bu cihazda 30 gün sorma" seçilirse bu tarayıcıda bir ay kod istenmez.
 */
export function TwoFactorForm({
  email,
  devCode: firstDevCode,
  resendIn = 60,
  onSuccess,
  onRestart,
}: {
  email: string;
  devCode?: string;
  resendIn?: number;
  onSuccess: () => void;
  /** Bekleyen giriş bitti (süre, deneme hakkı) ya da "başka hesapla giriş" → şifre ekranına dön */
  onRestart: (message?: string) => void;
}) {
  const [code, setCode] = useState("");
  const [trust, setTrust] = useState(false);
  const [error, setError] = useState<string>();
  const [shake, setShake] = useState(0);
  const [state, setState] = useState<SubmitState>("idle");
  const [left, setLeft] = useState(resendIn);
  const [devCode, setDevCode] = useState(firstDevCode);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const verify = (value = code) => {
    if (value.length !== 6) {
      setError("6 haneli kodu gir");
      setShake((n) => n + 1);
      return;
    }
    setState("loading");
    startTransition(async () => {
      const res = await verifyTwoFactor({ code: value, trust });
      if (res.ok) {
        setState("success");
        setTimeout(onSuccess, 650);
        return;
      }
      setState("idle");
      if ("restart" in res && res.restart) return onRestart(res.error);
      setError(res.fieldErrors?.code ?? res.error);
      setShake((n) => n + 1);
      setCode("");
    });
  };

  const resend = () => {
    startTransition(async () => {
      const res = await resendTwoFactor();
      if (res.ok) {
        setDevCode(res.devCode);
        setError(undefined);
        setCode("");
        setLeft(60);
        return;
      }
      if ("restart" in res && res.restart) return onRestart(res.error);
      if ("wait" in res && res.wait) setLeft(res.wait);
      setError(res.error);
    });
  };

  const other = () => {
    startTransition(async () => {
      await cancelTwoFactor();
      onRestart();
    });
  };

  return (
    <motion.form
      noValidate
      className="space-y-5"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      onSubmit={(e) => {
        e.preventDefault();
        verify();
      }}
    >
      <div className="flex items-center gap-3">
        <motion.span
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/12 text-primary"
          initial={{ rotate: -14, scale: 0.7 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 12 }}
        >
          <ShieldCheck className="size-5" />
        </motion.span>
        <div className="min-w-0 flex-1 text-sm">
          <p className="text-muted-foreground">Kodu şu adrese gönderdik:</p>
          <p className="truncate font-medium">{email}</p>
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

      <button
        type="button"
        onClick={() => setTrust((v) => !v)}
        className="flex items-center gap-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        aria-pressed={trust}
      >
        <span
          className={cn(
            "grid size-5 place-items-center rounded-md border transition-all duration-200",
            trust ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card",
          )}
        >
          <motion.span initial={false} animate={{ scale: trust ? 1 : 0 }}>
            <Check className="size-3.5" strokeWidth={3} />
          </motion.span>
        </span>
        Bu cihazda 30 gün sorma
      </button>

      <SubmitButton state={state}>Doğrula ve gir</SubmitButton>

      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={other} className="font-medium text-muted-foreground hover:text-foreground">
          Başka hesapla giriş
        </button>
        {left > 0 ? (
          <span className="text-muted-foreground tabular-nums">Yeni kod {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>
        ) : (
          <button type="button" onClick={resend} className="font-medium text-primary hover:underline">
            Tekrar gönder
          </button>
        )}
      </div>
    </motion.form>
  );
}
