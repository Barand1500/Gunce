"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Eye, EyeOff, KeyRound, Laptop, Monitor, ShieldCheck, Smartphone, Tablet } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/features/settings/components/parts";
import { formatDate, formatTime, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import type { DeviceKind, Session } from "../data";
import { useAccount } from "../store";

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
  sessions: Session[];
  lastLogin: string;
  pwChangedAt: string;
};

/** Güvenlik: solda şifre, sağda açık oturumlar; başlıkta son giriş */
export function SecuritySection({ userId, firstName, city, now, sessions, lastLogin, pwChangedAt }: Props) {
  const device = useThisDevice();
  const changed = useAccount((s) => s.pwChanged[userId]);
  const changedIso = changed ? new Date(changed).toISOString() : pwChangedAt;

  return (
    <Panel
      id="guvenlik"
      icon={ShieldCheck}
      title="Güvenlik"
      note={
        <>
          Son giriş {dayWord(lastLogin, now).toLocaleLowerCase("tr")}{" "}
          <span className="font-medium text-foreground tabular-nums">{formatTime(lastLogin)}</span> · {city} ·{" "}
          {device.name.split(" · ")[1] ?? "tarayıcı"}
        </>
      }
      bodyClassName="pb-5"
    >
      <div className="grid gap-x-10 gap-y-6 pt-2 lg:grid-cols-2 lg:divide-x lg:divide-border/70">
        <div className="lg:pr-10">
          <PasswordRow userId={userId} firstName={firstName} changedIso={changedIso} now={now} />
        </div>
        <div className="border-t border-border/70 pt-6 lg:-ml-10 lg:border-t-0 lg:pt-0 lg:pl-10">
          <Sessions userId={userId} now={now} sessions={sessions} device={device} city={city} />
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
  userId,
  firstName,
  changedIso,
  now,
}: {
  userId: string;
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
  const markPassword = useAccount((s) => s.markPassword);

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
    setStage("busy");
    // TODO(Aşama 1): changePassword Server Action — mevcut şifre sunucuda doğrulanır, yeni şifre hash'lenir
    await new Promise((r) => setTimeout(r, 900));
    if (current.length < 4) {
      setStage("form");
      setError("Mevcut şifre doğru görünmüyor.");
      return;
    }
    markPassword(userId, Date.now());
    reset();
    setStage("done");
  };

  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
          <KeyRound className="size-[18px]" />
        </span>
        <div>
          <p className="text-sm font-medium">Şifre</p>
          <p className="text-xs text-muted-foreground">Son değişiklik {relativeTime(changedIso, now)}.</p>
        </div>
      </div>

      <div className="min-w-0">
        <AnimatePresence mode="wait" initial={false}>
          {stage === "idle" && (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-wrap items-center gap-x-5 gap-y-2"
            >
              <span aria-hidden className="text-lg tracking-[0.3em] text-muted-foreground">
                ••••••••••
              </span>
              <Button variant="outline" size="sm" onClick={() => setStage("form")} className="rounded-full px-4">
                Şifreyi değiştir
              </Button>
            </motion.div>
          )}

          {(stage === "form" || stage === "busy") && (
            <motion.form
              key="form"
              onSubmit={submit}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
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
              className="flex items-center gap-4"
            >
              <LockSnap />
              <div>
                <p className="font-display text-lg font-semibold tracking-tight">Şifren değişti.</p>
                <p className="text-sm text-muted-foreground">
                  Diğer cihazlar bir sonraki açılışta yeni şifreyi soracak.{" "}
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

type Device = { name: string; kind: DeviceKind };

/** Bu cihazın adı: tarayıcıdan, sayfa açıldıktan sonra okunur */
function useThisDevice(): Device {
  const [d, setD] = useState<Device>({ name: "Bu bilgisayar · tarayıcı", kind: "desktop" });
  useEffect(() => {
    const ua = navigator.userAgent;
    const browser = /Edg\//.test(ua)
      ? "Edge"
      : /OPR\//.test(ua)
        ? "Opera"
        : /Firefox\//.test(ua)
          ? "Firefox"
          : /Chrome\//.test(ua)
            ? "Chrome"
            : /Safari\//.test(ua)
              ? "Safari"
              : "tarayıcı";
    const os = /iPhone/.test(ua)
      ? { name: "iPhone", kind: "phone" as const }
      : /iPad/.test(ua)
        ? { name: "iPad", kind: "tablet" as const }
        : /Android/.test(ua)
          ? { name: /Mobile/.test(ua) ? "Android telefon" : "Android tablet", kind: /Mobile/.test(ua) ? ("phone" as const) : ("tablet" as const) }
          : /Mac OS X/.test(ua)
            ? { name: "Mac", kind: "laptop" as const }
            : /Windows/.test(ua)
              ? { name: "Windows bilgisayar", kind: "desktop" as const }
              : { name: "Bilgisayar", kind: "desktop" as const };
    // Tarayıcı bilgisi yalnızca istemcide var
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setD({ name: `${os.name} · ${browser}`, kind: os.kind });
  }, []);
  return d;
}

function Sessions({
  userId,
  now,
  sessions,
  device,
  city,
}: {
  userId: string;
  now: string;
  sessions: Session[];
  device: Device;
  city: string;
}) {
  const closed = useAccount((s) => s.closed[userId]);
  const close = useAccount((s) => s.closeSessions);
  const reopen = useAccount((s) => s.reopenSessions);
  const toast = useWorkspace((s) => s.toast);
  const [confirm, setConfirm] = useState(false);
  const open = sessions.filter((s) => !closed?.includes(s.id));

  // "Emin misin?" birkaç saniye sonra kendiliğinden geri döner
  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => setConfirm(false), 3500);
    return () => clearTimeout(t);
  }, [confirm]);

  const end = (ids: string[], text: string) => {
    // TODO(Aşama 1): revokeSession Server Action
    close(userId, ids);
    toast(text, "info", { label: "Geri al", run: () => reopen(userId, ids) });
  };

  const list: (Session & { current?: boolean })[] = [
    { id: "this", kind: device.kind, name: device.name, place: city, current: true },
    ...open,
  ];

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div>
          <p className="text-sm font-medium">Açık oturumlar</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Tanımadığın bir cihaz görürsen kapat, sonra şifreni değiştir.</p>
        </div>
        {open.length > 0 && (
          <motion.button
            layout
            onClick={() => {
              if (!confirm) return setConfirm(true);
              setConfirm(false);
              end(
                open.map((s) => s.id),
                `${open.length} oturum kapatıldı`,
              );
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

      <ul>
        <AnimatePresence initial={false}>
          {list.map((s) => {
            const Icon = DEVICE_ICON[s.kind];
            return (
              <motion.li
                key={s.id}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0, x: 24, transition: { duration: 0.28 } }}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-4 border-b border-border/50 py-3.5 last:border-b-0">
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
                    <p className="flex flex-wrap items-center gap-x-2 truncate text-sm font-medium">
                      {s.name}
                      {s.current && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          Bu cihaz
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {s.place} · {s.current ? "şu an burada" : relativeTime(s.lastSeen!, now)}
                    </p>
                  </div>
                  {!s.current && (
                    <button
                      onClick={() => end([s.id], `${s.name.split(" · ")[0]} oturumu kapatıldı`)}
                      className="shrink-0 rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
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
        {open.length === 0 && (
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
