"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Eye, EyeOff, FlaskConical, MailCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useViewOnly } from "@/components/shell/view-as";
import { Button } from "@/components/ui/button";
import { OtpInput } from "@/components/ui/otp-input";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { audit } from "@/stores/audit";
import { confirmTwoFactorSetup, disableTwoFactor, startTwoFactorSetup, type TwoFactorState } from "../actions";

type Stage = "idle" | "sending" | "code" | "done" | "off";

/**
 * İki adımlı giriş: açıkken şifreden sonra e-postaya gelen 6 haneli kod da sorulur.
 * Açmak için e-postaya gelen kod doğrulanır (adrese gerçekten ulaşılabildiği görülsün);
 * kapatmak için şifre sorulur. Demo "Hızlı giriş" bundan muaftır.
 */
export function TwoFactorRow({ state, user }: { state: TwoFactorState; user: { id: string; name: string } }) {
  const router = useRouter();
  const viewOnly = useViewOnly();
  const [stage, setStage] = useState<Stage>("idle");
  const [email, setEmail] = useState("");
  const [devCode, setDevCode] = useState<string>();
  const [code, setCode] = useState("");
  const [trust, setTrust] = useState(true);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const reset = () => {
    setCode("");
    setPassword("");
    setShow(false);
    setError("");
    setDevCode(undefined);
  };

  const send = async () => {
    if (viewOnly.guard()) return;
    setStage((s) => (s === "code" ? s : "sending"));
    setError("");
    const r = await startTwoFactorSetup().catch(() => ({ ok: false as const, error: "Bağlantı koptu, tekrar dene" }));
    if (!r.ok) {
      if ("wait" in r && r.wait) setLeft(r.wait);
      setStage((s) => (s === "sending" ? "idle" : s));
      setError(r.error);
      return;
    }
    setEmail(r.email);
    setDevCode(r.devCode);
    setCode("");
    setLeft(60);
    setStage("code");
  };

  const confirm = async (value = code) => {
    if (busy) return;
    setBusy(true);
    const r = await confirmTwoFactorSetup({ code: value, trust }).catch(() => ({
      ok: false as const,
      error: "Bağlantı koptu, tekrar dene",
    }));
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      setShake((n) => n + 1);
      setCode("");
      if ("restart" in r && r.restart) setLeft(0);
      return;
    }
    audit("member.twoFactorOn", { type: "member", id: user.id, name: user.name }, ["İki adımlı giriş açıldı"]);
    reset();
    setStage("done");
    router.refresh();
  };

  const turnOff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || viewOnly.guard()) return;
    setBusy(true);
    const r = await disableTwoFactor({ password }).catch(() => ({ ok: false as const, error: "Bağlantı koptu, tekrar dene" }));
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    audit("member.twoFactorOff", { type: "member", id: user.id, name: user.name }, ["İki adımlı giriş kapatıldı"]);
    reset();
    setStage("idle");
    router.refresh();
  };

  const status = state.on ? (
    <span className="text-success">
      Açık{state.since ? ` · ${formatDate(state.since, { day: "numeric", month: "long" })} tarihinden beri` : ""}
    </span>
  ) : (
    "Kapalı"
  );

  return (
    <div>
      <div className="grid items-center gap-x-8 gap-y-4 md:grid-cols-[minmax(0,15rem)_1fr_auto]">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-full transition-colors",
              state.on ? "bg-success/12 text-success" : "bg-primary/10 text-primary",
            )}
          >
            <MailCheck className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium">İki adımlı giriş</p>
            <p className="text-xs text-muted-foreground">{status}</p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Şifren bir yerde ele geçse bile, e-postana gelen kod olmadan kimse hesabına giremez.
        </p>
        {stage === "idle" || stage === "done" ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setError("");
              if (state.on) setStage("off");
              else void send();
            }}
            className="justify-self-start rounded-full px-4 md:justify-self-end"
          >
            {state.on ? "Kapat" : "Aç"}
          </Button>
        ) : (
          <span className="hidden md:block" />
        )}
      </div>

      {error && (stage === "idle" || stage === "done") && <p className="mt-3 text-sm font-medium text-destructive">{error}</p>}

      <AnimatePresence mode="wait" initial={false}>
        {(stage === "sending" || stage === "code") && (
          <motion.div
            key="code"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            {/* Açıklama sütununun hizasında: solda kod kutuları, sağda nereye gittiği; altta tek satır eylemler */}
            <div className="pt-5 pb-1 md:pl-[17rem]">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-7">
                <div key={shake} className="w-full max-w-[17.5rem] shrink-0">
                  <OtpInput
                    value={code}
                    onChange={(v) => {
                      setCode(v);
                      if (error) setError("");
                    }}
                    onComplete={(v) => void confirm(v)}
                    error={!!error && shake > 0}
                    disabled={busy || stage !== "code"}
                  />
                </div>
                <div className="min-w-0 space-y-1.5 text-sm">
                  {stage === "sending" ? (
                    <p className="text-muted-foreground">Kod gönderiliyor…</p>
                  ) : (
                    <p className="text-muted-foreground">
                      6 haneli kodu <span className="font-medium break-all text-foreground">{email}</span> adresine gönderdik.
                    </p>
                  )}
                  {devCode && (
                    <button
                      type="button"
                      onClick={() => {
                        setCode(devCode);
                        void confirm(devCode);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <FlaskConical className="size-3.5 text-primary" />
                      Deneme modu: kod
                      <span className="font-mono font-semibold tracking-widest text-foreground">{devCode}</span>
                      <span className="font-medium text-primary">· Doldur</span>
                    </button>
                  )}
                  {error && <p className="font-medium text-destructive">{error}</p>}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Button size="sm" className="rounded-full px-5" disabled={busy || code.length !== 6} onClick={() => void confirm()}>
                  {busy ? "Doğrulanıyor…" : "Doğrula ve aç"}
                </Button>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
                  <input
                    type="checkbox"
                    checked={trust}
                    onChange={(e) => setTrust(e.target.checked)}
                    className="size-4 shrink-0 accent-primary"
                  />
                  Bu cihazda 30 gün sorma
                </label>
                <span className="flex items-center gap-4 sm:ml-auto">
                  {left > 0 ? (
                    <span className="text-sm text-muted-foreground tabular-nums">
                      Yeni kod {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
                    </span>
                  ) : (
                    <button type="button" onClick={() => void send()} className="text-sm font-medium text-primary hover:underline">
                      Tekrar gönder
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      reset();
                      setStage("idle");
                    }}
                    className="text-sm text-muted-foreground hover:text-foreground"
                  >
                    Vazgeç
                  </button>
                </span>
              </div>
            </div>
          </motion.div>
        )}

        {stage === "off" && (
          <motion.form
            key="off"
            onSubmit={turnOff}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="max-w-sm space-y-4 pt-5 md:ml-[17rem]">
              <p className="text-sm text-muted-foreground">Kapatmak için şifreni yaz. Girişte yalnızca şifren sorulur.</p>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-muted-foreground">Şifre</span>
                <input
                  type={show ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  autoComplete="current-password"
                  autoFocus
                  spellCheck={false}
                  className="h-11 w-full rounded-xl border border-input bg-card/70 px-3.5 text-sm tracking-wider transition-[border-color,box-shadow] outline-none focus:border-primary focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)] [&::-ms-reveal]:hidden"
                />
              </label>
              {error && <p className="text-sm font-medium text-destructive">{error}</p>}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pb-1">
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={busy || !password}
                  className="rounded-full border-destructive/40 px-5 text-destructive hover:bg-destructive/10"
                >
                  {busy ? "Kapatılıyor…" : "İki adımlı girişi kapat"}
                </Button>
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                >
                  {show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  {show ? "Gizle" : "Göster"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    setStage("idle");
                  }}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  Vazgeç
                </button>
              </div>
            </div>
          </motion.form>
        )}

        {stage === "done" && state.on && (
          <motion.div
            key="done"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-4 pt-5 md:pl-[17rem]"
          >
            <motion.span
              className="grid size-11 shrink-0 place-items-center rounded-full bg-success text-card"
              initial={{ scale: 0, rotate: -40 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 16, delay: 0.1 }}
            >
              <Check className="size-5" strokeWidth={3} />
            </motion.span>
            <div>
              <p className="font-display text-lg font-semibold tracking-tight">Kapı çift kilitli.</p>
              <p className="text-sm text-muted-foreground">
                Bir dahaki girişte şifrenden sonra e-postana gelen kodu soracağız.{" "}
                <button onClick={() => setStage("idle")} className="font-medium text-primary hover:underline">
                  Tamam
                </button>
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
