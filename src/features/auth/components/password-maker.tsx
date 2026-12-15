"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Lock } from "lucide-react";
import { Field } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ALTITUDE, PASSWORD_RULES, passwordScore } from "../password";

const ENVELOPE = "M0 -30C17 -30 25 -17 25 -5C25 8 13 15 7 23L-7 23C-13 15-25 8-25-5C-25-17-17-30 0-30Z";

/** Küçük Kapadokya balonu (giriş ekranlarında güç göstergesi, zarf süsü). */
export function MiniBalloon({ size = 28, className, flame = 0 }: { size?: number; className?: string; flame?: number }) {
  return (
    <svg viewBox="-28 -34 56 74" width={size} height={size * 1.32} className={className} aria-hidden>
      <path d={ENVELOPE} fill="var(--primary)" />
      <path d={ENVELOPE} fill="var(--sunset-3)" transform="scale(0.55 1)" />
      <path d={ENVELOPE} fill="var(--primary)" transform="scale(0.2 1)" />
      <ellipse cx="-11" cy="-14" rx="3.6" ry="9" fill="white" opacity="0.3" transform="rotate(18 -11 -14)" />
      <path d="M-7 23 L-4.5 30 M7 23 L4.5 30" stroke="var(--sunset-4)" strokeWidth="1.2" />
      {/* Ateş: her yeni kuralda bir kez parlar */}
      <motion.ellipse
        key={flame}
        cx="0"
        cy="26"
        rx="3"
        ry="5"
        fill="var(--sunset-3)"
        initial={{ opacity: 0, scaleY: 0.4 }}
        animate={{ opacity: [0, 1, 0], scaleY: [0.4, 1.4, 0.6] }}
        transition={{ duration: 0.6 }}
      />
      <rect x="-5.5" y="30" width="11" height="8" rx="1.8" fill="var(--sunset-4)" />
    </svg>
  );
}

/**
 * Yeni şifre alanı: kurallar tek tek işaretlenir, sağdaki balon güç arttıkça havalanır.
 * Yerde yatan sönük balon → bulutların üstünde süzülen balon.
 */
export function PasswordMaker({
  value,
  onChange,
  error,
  label = "Yeni şifre",
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: string;
  label?: string;
  autoFocus?: boolean;
}) {
  const score = passwordScore(value);
  const lift = score / 4;

  return (
    <div>
      <Field
        label={label}
        type="password"
        icon={Lock}
        autoComplete="new-password"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
      />

      <div className="mt-3 flex items-stretch gap-4">
        <ul className="grid flex-1 grid-cols-1 content-center gap-x-5 gap-y-2 min-[420px]:grid-cols-[auto_auto] min-[420px]:justify-start" aria-label="Şifre kuralları">
          {PASSWORD_RULES.map((r) => {
            const ok = r.test(value);
            return (
              <li key={r.id} className="flex items-center gap-2 text-[0.8rem] whitespace-nowrap">
                <span
                  className={cn(
                    "grid size-4.5 shrink-0 place-items-center rounded-full border transition-colors duration-300",
                    ok ? "border-success bg-success text-white" : "border-border bg-transparent",
                  )}
                >
                  <AnimatePresence initial={false}>
                    {ok && (
                      <motion.span
                        initial={{ scale: 0, rotate: -40 }}
                        animate={{ scale: 1, rotate: 0 }}
                        exit={{ scale: 0 }}
                        transition={{ type: "spring", stiffness: 500, damping: 18 }}
                      >
                        <Check className="size-3" strokeWidth={3.5} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                <span className={cn("transition-colors", ok ? "text-foreground" : "text-muted-foreground")}>{r.label}</span>
              </li>
            );
          })}
        </ul>

        {/* Gökyüzü şeridi: balon yükseldikçe ufuk aşağıda kalır */}
        <div className="relative w-16 shrink-0" aria-live="polite">
          <div className="relative h-[4.25rem] overflow-visible">
            {/* yer */}
            <span className="absolute inset-x-1 bottom-0 h-px bg-border" />
            {/* bulut: en tepede belirir */}
            <AnimatePresence>
              {score === 4 && (
                <motion.svg
                  viewBox="0 0 40 14"
                  className="absolute bottom-1 left-1/2 w-11 -translate-x-1/2 text-muted-foreground/40"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  aria-hidden
                >
                  <path
                    d="M6 13h28a5 5 0 0 0 0-10 7 7 0 0 0-13-1 6 6 0 0 0-10 3 4 4 0 0 0-5 8z"
                    fill="currentColor"
                  />
                </motion.svg>
              )}
            </AnimatePresence>
            <motion.div
              className="absolute left-1/2 -ml-[11px] origin-bottom"
              initial={false}
              animate={{
                bottom: `${lift * 70}%`,
                scaleY: score === 0 ? 0.72 : 1,
                rotate: score === 0 ? -14 : 0,
                opacity: value ? 1 : 0.55,
              }}
              transition={{ type: "spring", stiffness: 120, damping: 14 }}
            >
              <motion.div
                animate={score > 0 ? { y: [0, -2, 0] } : { y: 0 }}
                transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              >
                <MiniBalloon size={22} flame={score} />
              </motion.div>
            </motion.div>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={score}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className={cn(
                "mt-1 text-center font-serif text-[0.72rem] leading-tight italic",
                score >= 3 ? "text-success" : "text-muted-foreground",
              )}
            >
              {ALTITUDE[score]}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
