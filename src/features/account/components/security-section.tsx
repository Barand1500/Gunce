"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Eye, EyeOff, KeyRound, Laptop, Monitor, ShieldCheck, Smartphone, Tablet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useViewOnly } from "@/components/shell/view-as";
import { Button } from "@/components/ui/button";
import { Panel } from "@/features/settings/components/parts";
import { formatDate, formatTime, relativeTime } from "@/lib/format";
import type { DeviceKind } from "@/lib/user-agent";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { changeMyPassword, revokeMySession, revokeOtherSessions, type MySession, type TwoFactorState } from "../actions";
import { TwoFactorRow } from "./two-factor-row";

const DEVICE_ICON: Record<DeviceKind, typeof Monitor> = {
  desktop: Monitor,
  laptop: Laptop,
  phone: Smartphone,
  tablet: Tablet,
};

type Props = {
  userId: string;
  firstName: string;
  city: string;
  now: string;
  sessions: MySession[];
  lastLogin: string;
  pwChangedAt: string;
  twoFactor: TwoFactorState;
  fullName: string;
};

/**
 * Güvenlik: üstte tam genişlik şifre satırı (şifrenin yaşı bir çizgide), altında açık oturumlar
 * yan yana bir cihaz şeridi olarak. Oturum sayısı ne olursa olsun boş köşe kalmaz.
 */
export function SecuritySection({ userId, firstName, city, now, sessions, lastLogin, pwChangedAt, twoFactor, fullName }: Props) {
  const here = sessions.find((s) => s.current);

  return (
    <Panel
      id="guvenlik"
      icon={ShieldCheck}
      title="Güvenlik"
      note={
        <>
          Son giriş {dayWord(lastLogin, now).toLocaleLowerCase("tr")}{" "}
          <span className="font-medium text-foreground tabular-nums">{formatTime(lastLogin)}</span> · {city}
          {here ? ` · ${here.label}` : ""}
        </>
      }
      bodyClassName="pb-5"
    >
      <div className="pt-2">
        <PasswordRow firstName={firstName} changedIso={pwChangedAt} now={now} />
        <div className="mt-5 border-t border-border/70 pt-5">
          <TwoFactorRow state={twoFactor} user={{ id: userId, name: fullName }} />
        </div>
        <div className="mt-5 border-t border-border/70 pt-5">
          <Sessions now={now} sessions={sessions} />
        </div>
      </div>
    </Panel>
  );
}

function dayWord(iso: string, now: string) {
  const k = (s: string) => formatDate(s, { year: "numeric", month: "2-digit", day: "2-digit" });
  if (k(iso) === k(now)) return "Bugün";
  if (k(iso) === k(new Date(Date.parse(now) - 86_400_000).toISOString())) return "Dün";
  return formatDate(iso, { day: "numeric", month: "long" });
}

/* ─── Şifre ──────────────────────────────────────────────── */

type Rule = { id: string; label: string; ok: boolean };

function rulesFor(pw: string, repeat: string, current: string, first: string): Rule[] {
  const lower = pw.toLocaleLowerCase("tr");
  return [
    { id: "len", label: "En az 8 karakter", ok: pw.length >= 8 },
    { id: "case", label: "Büyük ve küçük harf", ok: /\p{Lu}/u.test(pw) && /\p{Ll}/u.test(pw) },
    { id: "num", label: "En az bir rakam", ok: /\d/.test(pw) },
    {
      id: "name",
      label: "İçinde adın geçmesin",
      ok: pw.length > 0 && !(first.length > 2 && lower.includes(first.toLocaleLowerCase("tr"))),
    },
    { id: "same", label: "Eskisinden farklı", ok: pw.length > 0 && pw !== current },
    { id: "match", label: "Tekrarı aynı", ok: repeat.length > 0 && pw === repeat },
  ];
}

const STRENGTH = [
  { word: "", line: "Bir şeyler yaz bakalım…" },
  { word: "zayıf", line: "Bunu kedim de tahmin eder. 🐈" },
  { word: "idare eder", line: "Fena değil, biraz daha uzat." },
  { word: "iyi", line: "İyi gidiyor." },
  { word: "sağlam", line: "Kale gibi. 🏰" },
];

function strength(pw: string) {
  if (!pw) return 0;
  let s = 1;
  if (pw.length >= 8 && /\p{Lu}/u.test(pw) && /\p{Ll}/u.test(pw)) s++;
  if (/\d/.test(pw) && pw.length >= 8) s++;
  if (pw.length >= 12 || (/[^\p{L}\d]/u.test(pw) && pw.length >= 10)) s++;
  return Math.min(4, s);
}

function PasswordRow({
  firstName,
  changedIso,
  now,
}: {
  firstName: string;
  changedIso: string;
  now: string;
}) {
  const [stage, setStage] = useState<"idle" | "form" | "busy" | "done">("idle");
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  const [repeat, setRepeat] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  // Şifre değişince diğer cihazlardaki oturumlar da kapansın mı? (önerilen: evet)
  const [revokeOthers, setRevokeOthers] = useState(true);
  const router = useRouter();
  const viewOnly = useViewOnly();

  const rules = rulesFor(pw, repeat, current, firstName);
  const score = strength(pw);
  const ready = current.length > 0 && rules.every((r) => r.ok);

  const reset = () => {
    // Şifreler yalnızca bu bileşenin belleğinde durur; işi bitince silinir
    setCurrent("");
    setPw("");
    setRepeat("");
    setShow(false);
    setError("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || stage === "busy") return;
    if (viewOnly.guard()) return;
    setStage("busy");
    // Mevcut şifre sunucuda doğrulanır, yeni şifre özetlenerek yazılır
    const res = await changeMyPassword({ current, next: pw, revokeOthers });
    if (!res.ok) {
      setStage("form");
      setError(res.error);
      return;
    }
    reset();
    setStage("done");
    router.refresh();
  };

  return (
    <div>
      <div className="grid items-center gap-x-8 gap-y-4 md:grid-cols-[minmax(0,15rem)_1fr_auto]">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <KeyRound className="size-5" />
          </span>
          <div>
            <p className="text-sm font-medium">Şifre</p>
            <p className="text-xs text-muted-foreground">Son değişiklik {relativeTime(changedIso, now)}.</p>
          </div>
        </div>
        <PasswordAge changedIso={changedIso} now={now} />
        {stage === "idle" ? (
          <Button variant="outline" size="sm" onClick={() => setStage("form")} className="justify-self-start rounded-full px-4 md:justify-self-end">
            Şifreyi değiştir
          </Button>
        ) : (
          <span className="hidden md:block" />
        )}
      </div>

      <div className="min-w-0">
        <AnimatePresence mode="wait" initial={false}>

          {(stage === "form" || stage === "busy") && (
            <motion.form
              key="form"
              onSubmit={submit}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden pt-5"
            >
              <div className="grid max-w-xl gap-x-3 gap-y-3 sm:grid-cols-2">
                <PwField
                  label="Mevcut şifre"
                  value={current}
                  onChange={(v) => {
                    setCurrent(v);
                    setError("");
                  }}
                  show={show}
                  autoComplete="current-password"
                  autoFocus
                  className="sm:col-span-2"
                />
                <PwField label="Yeni şifre" value={pw} onChange={setPw} show={show} autoComplete="new-password" />
                <PwField
                  label="Yeni şifre (tekrar)"
                  value={repeat}
                  onChange={setRepeat}
                  show={show}
                  autoComplete="new-password"
                />
              </div>

              {/* Güç: dört mürekkep çizgisi */}
              <div className="mt-5 max-w-xl">
                <div className="flex items-center gap-3">
                  <div className="flex flex-1 gap-1.5" aria-hidden>
                    {[1, 2, 3, 4].map((i) => (
                      <span key={i} className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-border">
                        <motion.span
                          className={cn(
                            "absolute inset-0 origin-left rounded-full",
                            score <= 1 ? "bg-destructive" : score === 2 ? "bg-warning" : "bg-success",
                          )}
                          initial={false}
                          animate={{ scaleX: score >= i ? 1 : 0 }}
                          transition={{ type: "spring", stiffness: 300, damping: 26, delay: (i - 1) * 0.04 }}
                        />
                      </span>
                    ))}
                  </div>
                  <span className="w-20 text-right text-xs font-semibold text-muted-foreground">
                    {STRENGTH[score].word}
                  </span>
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={score}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.18 }}
                    className="mt-1.5 text-sm text-muted-foreground"
                    aria-live="polite"
                  >
                    {STRENGTH[score].line}
                  </motion.p>
                </AnimatePresence>
              </div>

              {/* Kurallar: sağlandıkça işaretlenir */}
              <ul className="mt-4 grid max-w-xl gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                {rules.map((r) => (
                  <li key={r.id} className="flex items-center gap-2">
                    <span
                      className={cn(
                        "grid size-4 shrink-0 place-items-center rounded-full transition-colors duration-300",
                        r.ok ? "bg-success text-card" : "ring-1 ring-border ring-inset",
                      )}
                    >
                      <AnimatePresence>
                        {r.ok && (
                          <motion.span
                            initial={{ scale: 0, rotate: -40 }}
                            animate={{ scale: 1, rotate: 0 }}
                            exit={{ scale: 0 }}
                            transition={{ type: "spring", stiffness: 500, damping: 22 }}
                          >
                            <Check className="size-2.5" strokeWidth={3.5} />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                    <span
                      className={cn(
                        "transition-colors duration-300",
                        r.ok ? "text-foreground line-through decoration-foreground/25" : "text-muted-foreground",
                      )}
                    >
                      {r.label}
                    </span>
                  </li>
                ))}
              </ul>

              <label className="mt-5 flex max-w-xl cursor-pointer items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={revokeOthers}
                  onChange={(e) => setRevokeOthers(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                />
                <span>
                  Diğer cihazlardan da çıkış yap
                  <span className="block text-xs text-muted-foreground">Bu cihaz açık kalır; diğerleri yeni şifreyi sorar.</span>
                </span>
              </label>

              {error && <p className="mt-4 text-sm font-medium text-destructive">{error}</p>}

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 pb-1">
                <Button type="submit" size="sm" disabled={!ready || stage === "busy"} className="rounded-full px-5">
                  {stage === "busy" ? "Kilitleniyor…" : "Şifreyi değiştir"}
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
            </motion.form>
          )}

          {stage === "done" && (
            <motion.div
              key="done"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-4 pt-5"
            >
              <LockSnap />
              <div>
                <p className="font-display text-lg font-semibold tracking-tight">Şifren değişti.</p>
                <p className="text-sm text-muted-foreground">
                  {revokeOthers ? "Diğer cihazlardan çıkış yapıldı; orada yeni şifre sorulacak." : "Diğer cihazların açık kaldı."}{" "}
                  <button onClick={() => setStage("idle")} className="font-medium text-primary hover:underline">
                    Tamam
                  </button>
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/**
 * Şifrenin yaşı: "Yeni" ile "6 ay" arasında bir çizgi; nokta bugünkü yerinde durur.
 * Altı ayı geçince nokta çizginin sonunda bekler ve küçük bir hatırlatma çıkar.
 */
const PW_MAX_DAYS = 180;

function PasswordAge({ changedIso, now }: { changedIso: string; now: string }) {
  const days = Math.max(0, (Date.parse(now) - Date.parse(changedIso)) / 86_400_000);
  const at = Math.min(1, days / PW_MAX_DAYS);
  const line =
    at < 0.5 ? "Taze. Kale gibi duruyor. 🏰" : at < 1 ? "Yenileme zamanı yaklaşıyor." : "Altı ay oldu, yenileme zamanı.";
  return (
    <div className="min-w-0">
      <div className="relative h-5">
        <span
          aria-hidden
          className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full opacity-35"
          style={{ background: "linear-gradient(90deg, var(--success), var(--warning) 70%, var(--destructive))" }}
        />
        <motion.span
          aria-hidden
          className="absolute top-1/2 -ml-2 size-4 -translate-y-1/2 rounded-full bg-card"
          style={{
            boxShadow: `0 0 0 3px ${at < 0.5 ? "var(--success)" : at < 1 ? "var(--warning)" : "var(--destructive)"}, 0 4px 10px -4px rgb(var(--shadow-color) / 0.4)`,
          }}
          initial={{ left: "0%" }}
          whileInView={{ left: `${at * 100}%` }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 120, damping: 18, delay: 0.2 }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>Yeni</span>
        <span className="truncate text-center font-medium text-foreground/80">{line}</span>
        <span>6 ay</span>
      </div>
    </div>
  );
}

function PwField({
  label,
  value,
  onChange,
  show,
  className,
  ...rest
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  className?: string;
} & Omit<React.ComponentProps<"input">, "value" | "onChange" | "type">) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span>
      <input
        {...rest}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        className="h-11 w-full rounded-xl border border-input bg-card/70 px-3.5 text-sm tracking-wider transition-[border-color,box-shadow] outline-none focus:border-primary focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)] [&::-ms-reveal]:hidden"
      />
    </label>
  );
}

/** Kilit: halka iner, "tık" — şifre değişince bir kez oynar */
function LockSnap() {
  return (
    <motion.svg
      viewBox="0 0 40 44"
      className="size-12 shrink-0 text-success"
      initial={{ rotate: -8 }}
      animate={{ rotate: [-8, 0, -3, 0] }}
      transition={{ duration: 0.7, delay: 0.35 }}
      aria-hidden
    >
      <motion.path
        d="M11 20 V13 a9 9 0 0 1 18 0 V20"
        fill="none"
        stroke="currentColor"
        strokeWidth={3.2}
        strokeLinecap="round"
        initial={{ y: -7 }}
        animate={{ y: 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 14, delay: 0.25 }}
      />
      <rect x="5" y="19" width="30" height="22" rx="6" fill="currentColor" />
      <motion.path
        d="M14 30 l4 4 l8 -8"
        fill="none"
        stroke="var(--card)"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, delay: 0.55 }}
      />
    </motion.svg>
  );
}

/* ─── Oturumlar ──────────────────────────────────────────── */

/**
 * Açık oturumlar — sunucudaki gerçek oturumlar. "Bu cihaz" en üstte.
 * Kapatılan oturum o cihazda bir sonraki tıklamada giriş ekranına düşer.
 */
function Sessions({ now, sessions }: { now: string; sessions: MySession[] }) {
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const viewOnly = useViewOnly();
  const [confirm, setConfirm] = useState(false);
  // Kapatılanlar sunucudan yeni liste gelene kadar hemen gizlenir
  const [gone, setGone] = useState<string[]>([]);
  const list = sessions.filter((s) => !gone.includes(s.id));
  const others = list.filter((s) => !s.current);

  // "Emin misin?" birkaç saniye sonra kendiliğinden geri döner
  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => setConfirm(false), 3500);
    return () => clearTimeout(t);
  }, [confirm]);

  const endOne = async (s: MySession) => {
    if (viewOnly.guard()) return;
    setGone((g) => [...g, s.id]);
    const res = await revokeMySession(s.id);
    if (!res.ok) {
      setGone((g) => g.filter((x) => x !== s.id));
      toast(res.error, "info");
      return;
    }
    toast(`${s.label} oturumu kapatıldı`);
    router.refresh();
  };

  const endOthers = async () => {
    if (viewOnly.guard()) return;
    const ids = others.map((s) => s.id);
    setGone((g) => [...g, ...ids]);
    const res = await revokeOtherSessions();
    if (!res.ok) {
      setGone((g) => g.filter((x) => !ids.includes(x)));
      toast(res.error, "info");
      return;
    }
    toast(`${res.count ?? ids.length} oturum kapatıldı`);
    router.refresh();
  };

  return (
    <div id="oturumlar" className="scroll-mt-28">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div>
          <p className="text-sm font-medium">
            Açık oturumlar <span className="text-muted-foreground tabular-nums">· {list.length}</span>
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">Tanımadığın bir cihaz görürsen kapat, sonra şifreni değiştir.</p>
        </div>
        {others.length > 0 && (
          <motion.button
            layout
            onClick={() => {
              if (!confirm) return setConfirm(true);
              setConfirm(false);
              void endOthers();
            }}
            className={cn(
              "h-8 rounded-full px-3 text-xs font-semibold transition-colors",
              confirm ? "bg-destructive text-destructive-foreground" : "text-destructive ring-1 ring-destructive/30 ring-inset hover:bg-destructive/10",
            )}
          >
            {confirm ? "Emin misin? Bir daha dokun" : "Diğerlerini kapat"}
          </motion.button>
        )}
      </div>

      {/* Cihaz şeridi: yan yana sütunlar, ince çizgilerle ayrılır (kutu yok) */}
      <ul className="grid gap-x-0 sm:grid-cols-2 sm:gap-y-3 lg:grid-cols-4">
        <AnimatePresence initial={false}>
          {list.map((s) => {
            const Icon = DEVICE_ICON[s.kind];
            return (
              <motion.li
                key={s.id}
                layout
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85, y: 8, transition: { duration: 0.24 } }}
                className="min-w-0 border-b border-border/50 last:border-b-0 sm:border-b-0 sm:border-l sm:border-border/70 sm:pr-3 sm:pl-4"
              >
                <div className="flex h-full items-center gap-3 py-3 sm:flex-col sm:items-start sm:gap-2.5 sm:py-1">
                  <span
                    className={cn(
                      "relative grid size-10 shrink-0 place-items-center rounded-full",
                      s.current ? "bg-primary/12 text-primary" : "text-muted-foreground ring-1 ring-border ring-inset",
                    )}
                  >
                    <Icon className="size-[18px]" />
                    {s.current && (
                      <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full bg-success ring-2 ring-background" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {s.current ? "Şu an burada" : `Son etkinlik ${relativeTime(s.lastActive, now)}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {s.place} · giriş {formatDate(s.createdAt, { day: "numeric", month: "long" })}
                    </p>
                  </div>
                  {s.current ? (
                    <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary sm:self-start">
                      Bu cihaz
                    </span>
                  ) : (
                    <button
                      onClick={() => void endOne(s)}
                      className="shrink-0 rounded-full px-2 py-1 text-xs font-medium sm:-ml-2 sm:self-start text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    >
                      Çıkış yap
                    </button>
                  )}
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      <AnimatePresence>
        {others.length === 0 && (
          <motion.p
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-3 text-sm text-muted-foreground"
          >
            Yalnızca bu cihazdasın. Huzurlu. 🍃
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
