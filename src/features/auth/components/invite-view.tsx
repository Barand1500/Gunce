"use client";

import { AnimatePresence, motion } from "motion/react";
import { AtSign, Scissors, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { GunceLogo, GunceMark } from "@/components/brand/gunce-logo";
import { useIntroReady } from "@/components/brand/intro";
import { Aurora } from "@/components/motion/aurora";
import { Field } from "@/components/ui/input";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Mascot } from "@/features/tour/mascot";
import { useCompanyName } from "@/hooks/use-company-name";
import { useSettings } from "@/stores/settings";
import { firstName } from "@/lib/format";
import { TIME_ZONE } from "@/lib/utils";
import { ease } from "@/theme/motion";
import { acceptInvite } from "../actions";
import { rememberEmail, setWelcomePerson, useNowMinute } from "../client";
import { branchName, roleName, type Invite, type InviteLookup } from "../invite";
import { passwordOk } from "../password";
import { Envelope } from "./envelope";
import { PasswordMaker } from "./password-maker";
import { SubmitButton, type SubmitState } from "./submit-button";
import { SuccessOverlay } from "./success-overlay";
import { Valley } from "./valley";

const sunsetBg = {
  background: "linear-gradient(160deg, var(--sunset-4) 0%, var(--sunset-2) 48%, var(--sunset-1) 100%)",
};

type Stage = "sealed" | "opening" | "letter";

/**
 * Davet: önce mühürlü bir zarf gelir. Mühre dokununca zarf açılır, mektup çıkar;
 * mektubun altındaki "yanıt kuponu"nda kişi adını onaylar ve kendi şifresini seçer.
 */
export function InviteView({ code, lookup }: { code: string; lookup: InviteLookup }) {
  const ready = useIntroReady();
  const now = useNowMinute();

  return (
    <div className="grain relative min-h-dvh overflow-hidden text-brand-foreground" style={sunsetBg}>
      <Aurora intensity={0.8} />
      {ready && (
        <Valley className="fixed h-[42%] opacity-90" delay={0.2} />
      )}

      <header className="relative z-20 flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),1.25rem)] sm:px-8 sm:pt-7">
        {ready ? <GunceLogo size={28} animated tone="light" /> : <div className="h-7" />}
        <ThemeToggle className="border-white/20 bg-white/10 text-brand-foreground hover:bg-white/20" />
      </header>

      {ready && now > 0 && (
        <div className="relative z-10">
          {lookup.status === "ok" ? (
            <Letter code={code} invite={lookup.invite} now={now} />
          ) : (
            <Problem expired={lookup.status === "expired"} by={lookup.status === "expired" ? lookup.invite.by : undefined} />
          )}
        </div>
      )}
    </div>
  );
}

function Letter({ code, invite, now }: { code: string; invite: Invite; now: number }) {
  const router = useRouter();
  const company = useCompanyName();
  const branches = useSettings((s) => s.branches);
  const [stage, setStage] = useState<Stage>("sealed");
  const [name, setName] = useState(invite.name);
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [state, setState] = useState<SubmitState>("idle");
  const [torn, setTorn] = useState(false);
  const [done, setDone] = useState(false);
  const [, startTransition] = useTransition();
  const first = firstName(invite.name);
  const date = new Intl.DateTimeFormat("tr-TR", { timeZone: TIME_ZONE, day: "numeric", month: "long", year: "numeric" }).format(now);
  const daysLeft = Math.max(1, Math.ceil((invite.exp - now) / 86_400_000));

  const open = () => {
    setStage("opening");
    setTimeout(() => setStage("letter"), 1500);
  };

  const accept = () => {
    const errs: Record<string, string> = {};
    if (name.trim().split(/\s+/).length < 2) errs.name = "Ad ve soyadını yaz";
    if (!passwordOk(password)) errs.password = "Balonu biraz daha yükselt: kurallardan en az üçü";
    if (Object.keys(errs).length) return setErrors(errs);
    setState("loading");
    startTransition(async () => {
      const res = await acceptInvite({ code, name, password });
      if (!res.ok) {
        setState("idle");
        return setErrors(res.fieldErrors ?? { form: res.error });
      }
      setState("success");
      setPassword("");
      rememberEmail(invite.email);
      setWelcomePerson({ name: name.trim().replace(/\s+/g, " "), title: invite.title, branch: branchName(invite.branch, branches) });
      setTimeout(() => setTorn(true), 350);
      setTimeout(() => setDone(true), 1000);
      setTimeout(() => router.push("/hosgeldin"), 2700);
    });
  };

  return (
    <>
      <AnimatePresence mode="wait">
        {stage !== "letter" ? (
          <motion.section
            key="envelope"
            className="flex min-h-[calc(100dvh-5rem)] flex-col items-center justify-center px-6 pb-[18vh] text-center"
            exit={{ opacity: 0, y: 30, scale: 0.96, transition: { duration: 0.35 } }}
          >
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: stage === "sealed" ? 0.85 : 0, y: 0 }}
              transition={{ delay: stage === "sealed" ? 0.2 : 0, duration: stage === "sealed" ? 0.6 : 0.25 }}
              className="font-mono text-[11px] tracking-[0.3em] uppercase"
            >
              {invite.by} gönderdi
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
              animate={stage === "sealed" ? { opacity: 1, y: 0, filter: "blur(0px)" } : { opacity: 0, y: -8, filter: "blur(6px)" }}
              transition={stage === "sealed" ? { delay: 0.3, duration: 0.7, ease: ease.out } : { duration: 0.3 }}
              className="mt-3 font-serif text-4xl italic drop-shadow-[0_2px_12px_rgb(0_0_0/0.25)] sm:text-5xl"
            >
              {first}, sana bir mektup var.
            </motion.h1>

            <motion.div
              initial={{ opacity: 0, y: 60, rotate: -8 }}
              animate={{ opacity: 1, y: 0, rotate: -2 }}
              transition={{ type: "spring", stiffness: 90, damping: 14, delay: 0.5 }}
              className="mt-10 w-[min(84vw,400px)]"
            >
              <motion.div
                animate={stage === "sealed" ? { y: [0, -6, 0], rotate: [0, 1, 0] } : { y: 0, rotate: 2 }}
                transition={stage === "sealed" ? { duration: 4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.4 }}
              >
                <Envelope open={stage === "opening"} onSeal={open} pulse sealLabel="Mührü kır, daveti aç" />
              </motion.div>
            </motion.div>

            <motion.button
              type="button"
              onClick={open}
              disabled={stage !== "sealed"}
              initial={{ opacity: 0 }}
              animate={{ opacity: stage === "sealed" ? 1 : 0 }}
              transition={{ delay: stage === "sealed" ? 1.2 : 0 }}
              className="mt-8 font-serif text-lg italic underline decoration-white/40 underline-offset-4 transition hover:decoration-white"
            >
              Mührü kırmak için dokun
            </motion.button>
          </motion.section>
        ) : (
          <motion.section
            key="letter"
            className="flex justify-center px-3 pt-6 pb-24 sm:px-6 sm:pt-10"
            initial={{ opacity: 0, y: 80, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 110, damping: 18 }}
          >
            <article
              className="relative w-full max-w-[34rem] rounded-[6px] px-6 pt-8 pb-7 sm:px-11 sm:pt-11 sm:pb-9"
              style={{
                background: "var(--paper)",
                color: "var(--paper-ink)",
                boxShadow: "0 1px 0 var(--paper-edge), 0 40px 80px -40px rgb(0 0 0 / 0.6)",
              }}
            >
              {/* Antet */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-2">
                  <GunceMark size={22} />
                  {company && <span className="text-xs opacity-60">{company}</span>}
                </div>
                <p className="text-right font-serif text-sm italic opacity-70">
                  {branchName(invite.branch, branches)}, {date}
                </p>
              </div>

              <p className="mt-8 font-serif text-3xl italic sm:text-4xl">Sevgili {first},</p>
              <div className="mt-4 space-y-3 font-serif text-[1.08rem] leading-relaxed">
                <p>
                  {invite.by} seni <b className="font-semibold not-italic">Günce</b>’ye davet etti.{" "}
                  {branchName(invite.branch, branches)} ekibinde <b className="font-semibold">{invite.title}</b> olarak yerin hazır.
                </p>
                <p className="opacity-80">
                  Burada her gün küçük bir iz bırakıyoruz: raporlar, görevler, toplantılar… arada bir de çay.
                </p>
              </div>
              <div className="mt-6 text-right">
                <p className="font-serif text-sm italic opacity-60">Sevgiyle,</p>
                <p className="font-serif text-2xl italic">{invite.by}</p>
              </div>

              {/* Yanıt kuponu: kesik çizgiden koparılır */}
              <motion.div
                initial={false}
                animate={torn ? { y: 120, rotate: 7, opacity: 0 } : { y: 0, rotate: 0, opacity: 1 }}
                transition={{ duration: 0.7, ease: ease.in }}
                style={{ originX: 0 }}
              >
                <div className="relative my-7 flex items-center" aria-hidden>
                  <span className="h-0 flex-1 border-t-2 border-dashed" style={{ borderColor: "var(--paper-line)" }} />
                  <Scissors className="absolute -left-1 size-4 -rotate-90 opacity-50" />
                  <span className="ml-3 font-mono text-[10px] tracking-[0.2em] uppercase opacity-50">Yanıt kuponu</span>
                </div>

                <form
                  noValidate
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    accept();
                  }}
                >
                  <Field
                    label="Adın soyadın"
                    icon={User}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors((x) => ({ ...x, name: undefined }));
                    }}
                    error={errors.name}
                  />
                  <div className="flex items-center gap-2 px-1 text-sm opacity-75">
                    <AtSign className="size-4 shrink-0" />
                    <span className="truncate font-medium">{invite.email}</span>
                    <span className="ml-auto shrink-0 font-serif italic">{roleName(invite.role)}</span>
                  </div>
                  <PasswordMaker
                    label="Kendi şifren"
                    value={password}
                    onChange={(v) => {
                      setPassword(v);
                      if (errors.password) setErrors((x) => ({ ...x, password: undefined }));
                    }}
                    error={errors.password}
                  />
                  {errors.form && (
                    <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{errors.form}</p>
                  )}
                  <SubmitButton state={state}>Daveti kabul et</SubmitButton>
                  <p className="text-center font-serif text-sm italic opacity-60">
                    Bu davet {daysLeft} gün daha geçerli.
                  </p>
                </form>
              </motion.div>
            </article>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>{done && <SuccessOverlay />}</AnimatePresence>
    </>
  );
}

function Problem({ expired, by }: { expired: boolean; by?: string }) {
  return (
    <section className="flex min-h-[calc(100dvh-5rem)] flex-col items-center justify-center px-6 pb-[22vh] text-center">
      <motion.div
        initial={{ scale: 0.6, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 240, damping: 16 }}
      >
        <Mascot mood={expired ? "sleep" : "lost"} size={130} />
      </motion.div>
      <motion.h1
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl"
      >
        {expired ? "Bu davetin süresi dolmuş." : "Bu davet bulunamadı."}
      </motion.h1>
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 0.9, y: 0 }}
        transition={{ delay: 0.28 }}
        className="mt-3 max-w-md font-serif text-lg italic"
      >
        {expired
          ? `Davetler 7 gün geçerli. ${by ? firstName(by) : "Yöneticin"} sana yeni bir link gönderebilir.`
          : "Link eksik kopyalanmış ya da daha önce kullanılmış olabilir. Linki gönderen kişiye bir sor."}
      </motion.p>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-7">
        <Link
          href="/giris"
          className="inline-flex h-11 items-center rounded-full bg-brand-foreground px-6 text-sm font-medium text-[var(--sunset-4)] transition-transform hover:-translate-y-0.5"
        >
          Hesabım var, giriş yap
        </Link>
      </motion.div>
    </section>
  );
}
