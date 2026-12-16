"use client";

import { motion } from "motion/react";
import { Check, Lock, Mail } from "lucide-react";
import { useState, useTransition } from "react";
import { Field } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { loginWithPassword } from "../actions";
import { SubmitButton, type SubmitState } from "./submit-button";

export function PasswordForm({
  email,
  onEmailChange,
  onForgot,
  onSuccess,
  onTwoFactor,
}: {
  email: string;
  onEmailChange: (v: string) => void;
  onForgot: () => void;
  onSuccess: () => void;
  /** Şifre doğru, iki adımlı giriş açık: kod ekranına geç */
  onTwoFactor?: (email: string, devCode?: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [state, setState] = useState<SubmitState>("idle");
  const [, startTransition] = useTransition();

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setState("loading");
        startTransition(async () => {
          const res = await loginWithPassword({ email, password, remember });
          if (res.ok && res.twoFactor) {
            setErrors({});
            setPassword("");
            setState("idle");
            onTwoFactor?.(res.twoFactor.email, res.devCode);
          } else if (res.ok) {
            setErrors({});
            setState("success");
            setTimeout(onSuccess, 650);
          } else {
            setErrors(res.fieldErrors ?? { form: res.error });
            setState("idle");
          }
        });
      }}
    >
      <Field
        label="E-posta"
        type="email"
        icon={Mail}
        autoComplete="email"
        value={email}
        onChange={(e) => onEmailChange(e.target.value)}
        error={errors.email}
      />
      <Field
        label="Şifre"
        type="password"
        icon={Lock}
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password}
      />

      <div className="flex items-center justify-between pt-1 text-sm">
        <button
          type="button"
          onClick={() => setRemember((v) => !v)}
          className="flex items-center gap-2.5 text-muted-foreground transition-colors hover:text-foreground"
          aria-pressed={remember}
        >
          <span
            className={cn(
              "grid size-5 place-items-center rounded-md border transition-all duration-200",
              remember ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card",
            )}
          >
            <motion.span initial={false} animate={{ scale: remember ? 1 : 0 }}>
              <Check className="size-3.5" strokeWidth={3} />
            </motion.span>
          </span>
          Beni hatırla
        </button>
        <button type="button" onClick={onForgot} className="font-medium text-primary hover:underline">
          Şifremi unuttum
        </button>
      </div>

      {errors.form && (
        <motion.p
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
        >
          {errors.form}
        </motion.p>
      )}

      <SubmitButton state={state} className="mt-2">
        Giriş yap
      </SubmitButton>
    </form>
  );
}
