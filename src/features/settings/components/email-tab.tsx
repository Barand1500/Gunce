"use client";

import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff, Inbox, Loader2, Mail, Send, Sparkles, WandSparkles } from "lucide-react";
import { useState, useTransition } from "react";
import { GunceMark } from "@/components/brand/gunce-logo";
import { useShell } from "@/components/shell/shell-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSettings, type Smtp } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { detectSmtp, type SmtpGuess } from "../smtp-detect";
import { Field, LineInput, Panel, Warn, useAutosave } from "./parts";

const isEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s.trim());
const securityOf = (port: string) => (port === "465" ? "SSL/TLS" : port === "587" ? "STARTTLS" : port ? "Özel" : "—");

/**
 * E-posta: solda giden posta sunucusu (Otomatik ayarla ile alan adından bulunur),
 * sağda postaların gelen kutusunda nasıl görüneceğinin önizlemesi ve deneme postası.
 * TODO(Aşama 7): deneme postası gerçek SMTP ile gönderilecek; şimdilik yalnızca önizleme.
 */
export function EmailTab() {
  const smtp = useSettings((s) => s.smtp);
  const save = useSettings((s) => s.setSmtp);
  const d = useAutosave<Smtp>(smtp, save, { delay: 900, valid: (s) => !!s.host.trim() && !!s.port });
  const v = d.value;
  const [reveal, setReveal] = useState(false);
  const [guess, setGuess] = useState<SmtpGuess | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const auto = () =>
    start(async () => {
      setError(null);
      const r = await detectSmtp(v.user);
      if (!r.ok) {
        setGuess(null);
        setError(r.error);
        return;
      }
      setGuess(r.guess);
      d.set({ host: r.guess.host, port: r.guess.port });
    });

  return (
    <Panel
      id="eposta"
      icon={Mail}
      title="Giden posta"
      note="Hatırlatmalar, toplantı davetleri ve otomatik raporlar bu sunucudan çıkar."
    >
      <div className="grid gap-x-8 gap-y-6 pt-2 pb-3 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] @5xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        {/* Sunucu */}
        <div className="flex min-w-0 flex-col">
          <div className="border-b border-border/70 pb-4">
            <Field label="Gönderen adres" hint="Günce postaları bu hesaptan çıkar; SMTP kullanıcı adı da budur">
              <div className="flex flex-col gap-2 @md:flex-row">
                <LineInput
                  aria-label="Gönderen e-posta adresi"
                  type="email"
                  value={v.user}
                  placeholder="gunce@ornek.com"
                  onChange={(e) => {
                    d.set({ user: e.target.value.trim() });
                    setGuess(null);
                    setError(null);
                  }}
                />
                <Button
                  variant="outline"
                  onClick={auto}
                  disabled={pending || !isEmail(v.user)}
                  className="h-11 rounded-xl @md:w-auto"
                >
                  {pending ? <Loader2 className="animate-spin" /> : <WandSparkles />}
                  Otomatik ayarla
                </Button>
              </div>
              <AnimatePresence initial={false}>
                {guess && (
                  <motion.div
                    key={guess.host}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex items-start gap-2.5 rounded-xl bg-success/10 px-3 py-2.5 text-xs"
                  >
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-success" />
                    <span className="min-w-0">
                      <span className="font-semibold text-foreground">{guess.provider}</span>{" "}
                      <span className="text-muted-foreground">
                        {guess.via === "known"
                          ? "· adres tanındı"
                          : guess.via === "mx"
                            ? "· alan adının posta kaydından bulundu"
                            : "· en olası ayar"}
                        {" · "}
                        <span className="font-mono">
                          {guess.host}:{guess.port}
                        </span>{" "}
                        · {guess.security}
                      </span>
                      {guess.note && <span className="mt-1 block text-muted-foreground">{guess.note}</span>}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
              {error && <Warn>{error}</Warn>}
            </Field>
          </div>

          <div className="border-b border-border/70 py-4">
            <Field label="Sunucu" hint="SMTP adresi, portu ve güvenlik">
              <div className="grid grid-cols-[6.5rem_auto] items-center gap-2 @md:grid-cols-[1fr_6.5rem_auto]">
                <LineInput
                  aria-label="SMTP sunucusu"
                  value={v.host}
                  onChange={(e) => d.set({ host: e.target.value.trim() })}
                  placeholder="mail.ornek.com"
                  className="col-span-2 @md:col-span-1"
                />
                <LineInput
                  aria-label="Port"
                  inputMode="numeric"
                  value={v.port}
                  onChange={(e) => d.set({ port: e.target.value.replace(/\D/g, "").slice(0, 5) })}
                  className="tabular-nums"
                />
                <span className="justify-self-start rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                  {securityOf(v.port)}
                </span>
              </div>
              {(!v.host.trim() || !v.port) && <Warn>Sunucu adresi ve port gerekli.</Warn>}
            </Field>
          </div>

          <div className="grid gap-x-6 gap-y-4 py-4 @xl:grid-cols-2 @3xl:grid-cols-1 @5xl:grid-cols-2">
            <Field label="Şifre" hint="Sunucuda şifrelenerek saklanacak; geçmişe yazılmaz">
              <div className="flex items-center gap-1">
                <LineInput
                  aria-label="Şifre"
                  type={reveal ? "text" : "password"}
                  value={v.pass}
                  onChange={(e) => d.set({ pass: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setReveal((r) => !r)}
                  aria-label={reveal ? "Şifreyi gizle" : "Şifreyi göster"}
                  className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>
            <Field label="Gönderen adı" hint="Gelen kutusunda görünen ad">
              <LineInput aria-label="Gönderen adı" value={v.from} onChange={(e) => d.set({ from: e.target.value })} />
            </Field>
          </div>
        </div>

        <MailPreview smtp={v} />
      </div>
    </Panel>
  );
}

/* ─── Önizleme: küçük bir gelen kutusu ───────────────────── */

type Item = { id: string; subject: string; teaser: string; when: string; test?: boolean };

const SAMPLE: Item[] = [
  {
    id: "remind",
    subject: "Bugünün raporu seni bekliyor",
    teaser: "Merhaba, bugün neler yaptın? İki dakikanı…",
    when: "17:30",
  },
  { id: "weekly", subject: "Haftanın özeti", teaser: "Bu hafta 23 görev kapandı, 31 rapor yazıldı…", when: "Cuma" },
];

function MailPreview({ smtp }: { smtp: Smtp }) {
  const { viewer } = useShell();
  const company = useSettings((s) => s.company);
  const toast = useWorkspace((s) => s.toast);
  const [to, setTo] = useState(viewer.email ?? "");
  const [items, setItems] = useState<Item[]>(SAMPLE);
  const [open, setOpen] = useState("remind");
  const [flying, setFlying] = useState(0);
  const sender = smtp.from || company.name || "Günce";
  const first = viewer.name.split(" ")[0];
  const current = items.find((i) => i.id === open) ?? items[0];
  const ok = isEmail(to);

  const send = () => {
    if (!ok) return;
    // TODO(Aşama 7): gerçek SMTP ile deneme postası. Şimdilik önizlemenin gelen kutusuna düşer.
    const id = `test-${Date.now()}`;
    setFlying((n) => n + 1);
    setTimeout(() => {
      setItems((list) => [
        {
          id,
          subject: "Günce'den deneme postası",
          teaser: `${smtp.host}:${smtp.port} üzerinden`,
          when: "şimdi",
          test: true,
        },
        ...list.filter((x) => !x.test),
      ]);
      setOpen(id);
    }, 550);
    toast(`Önizleme: deneme postası ${to.trim()} için hazır. Gerçek gönderim sunucu bağlanınca açılacak.`, "info");
  };

  return (
    <section aria-label="Gelen kutusu önizlemesi" className="flex min-w-0 flex-col">
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl bg-muted/60">
        {/* Gelen kutusu */}
        <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-2">
          <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Inbox className="size-3.5" /> Önizleme
          </span>
          <span className="min-w-0 truncate text-[11px] text-muted-foreground">{to.trim() || "alıcı yok"}</span>
        </div>
        <ul className="px-2">
          <AnimatePresence initial={false}>
            {items.map((it) => {
              const on = it.id === current.id;
              return (
                <motion.li
                  key={it.id}
                  layout
                  initial={{ opacity: 0, y: -10, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                >
                  <button
                    type="button"
                    onClick={() => setOpen(it.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
                      on ? "shadow-soft bg-card" : "hover:bg-card/60",
                    )}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/12 text-xs font-semibold text-primary">
                      {sender.slice(0, 1).toLocaleUpperCase("tr")}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn("truncate text-[13px]", on || it.test ? "font-semibold" : "font-medium")}>
                          {it.subject}
                        </span>
                        <span
                          className={cn(
                            "shrink-0 text-[11px]",
                            it.test ? "font-semibold text-primary" : "text-muted-foreground",
                          )}
                        >
                          {it.when}
                        </span>
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">{it.teaser}</span>
                    </span>
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>

        {/* Açık posta */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.article
            key={current.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="m-2 mt-2.5 flex-1 rounded-xl bg-card px-4 pt-3.5 pb-4"
          >
            <p className="truncate text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{sender}</span> ‹{smtp.user || "—"}›
            </p>
            <p className="truncate text-xs text-muted-foreground">Kime: {to.trim() || "—"}</p>
            <h3 className="mt-2 font-display text-[0.95rem] font-semibold tracking-tight">{current.subject}</h3>

            <div className="mt-3 border-t border-border/70 pt-3">
              <div className="flex items-center gap-2">
                {company.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={company.logo} alt="" className="size-6 rounded-full object-contain" />
                ) : (
                  <GunceMark size={22} />
                )}
                <span className="text-xs font-semibold">{company.name || "Günce"}</span>
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
                {current.test ? (
                  <>
                    Merhaba {first}, bu bir deneme postası. Bunu okuyorsan Günce&apos;nin postaları{" "}
                    <span className="font-medium text-foreground">{smtp.host || "sunucun"}</span> üzerinden yola
                    çıkabilir.
                  </>
                ) : current.id === "weekly" ? (
                  <>Merhaba {first}, bu hafta ekip 23 görevi kapattı ve 31 rapor yazdı. Öne çıkanlar aşağıda.</>
                ) : (
                  <>Merhaba {first}, bugün neler yaptın? İki dakikanı ayır, günün izini bırak.</>
                )}
              </p>
              {!current.test && (
                <span className="mt-3 inline-flex h-8 items-center rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground">
                  {current.id === "weekly" ? "Özeti aç" : "Raporu yaz"}
                </span>
              )}
              <p className="mt-4 text-[11px] text-muted-foreground/80">
                {company.name}
                {company.slogan ? ` · ${company.slogan}` : ""}
              </p>
            </div>
          </motion.article>
        </AnimatePresence>
      </div>

      {/* Deneme postası */}
      <div className="mt-3 flex flex-col gap-2">
        <LineInput
          aria-label="Deneme postasının alıcısı"
          type="email"
          placeholder="Deneme kime gitsin?"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="w-full"
        />
        <Button onClick={send} disabled={!ok} className="h-11 w-full overflow-visible rounded-xl">
          <span className="relative grid size-4 place-items-center">
            <AnimatePresence initial={false}>
              <motion.span
                key={flying}
                className="absolute"
                initial={flying ? { scale: 0, opacity: 0 } : false}
                animate={{ scale: 1, opacity: 1, x: 0, y: 0, rotate: 0 }}
                exit={{ x: 60, y: -70, rotate: 20, opacity: 0, transition: { duration: 0.55, ease: "easeIn" } }}
                transition={{ delay: flying ? 0.45 : 0, type: "spring", stiffness: 300, damping: 20 }}
              >
                <Send className="size-4" />
              </motion.span>
            </AnimatePresence>
          </span>
          Deneme gönder
        </Button>
      </div>
      {to && !ok && <p className="mt-1.5 text-xs font-medium text-destructive">Bu adres geçerli görünmüyor.</p>}
    </section>
  );
}
