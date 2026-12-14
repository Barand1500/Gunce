"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { GunceLogo } from "@/components/brand/gunce-logo";
import { Mascot, type Mood } from "@/features/tour/mascot";

/**
 * Tam sayfa durum ekranı (404, hata). Güni ortada, arkada yumuşak gün batımı ışığı.
 */
export function StatusPage({
  code,
  mood,
  title,
  text,
  primary,
  secondary,
}: {
  code: string;
  mood: Mood;
  title: string;
  text: string;
  primary: { label: string; href?: string; onClick?: () => void };
  secondary?: { label: string; href: string };
}) {
  const btn =
    "inline-flex h-11 items-center rounded-full px-6 text-sm font-medium transition-transform hover:-translate-y-0.5 active:translate-y-0";
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-6">
      {/* Gün batımı ışığı */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 size-[44rem] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{ background: "radial-gradient(circle, var(--sunset-2), transparent 65%)" }}
      />
      <Link href="/panel" className="absolute top-6 left-6" aria-label="Günce">
        <GunceLogo size={26} />
      </Link>

      <div className="relative flex flex-col items-center text-center">
        {/* Kocaman, soluk kod rakamları; Güni önünde */}
        <div className="relative">
          <motion.p
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="font-display text-[9rem] leading-none font-bold tracking-tighter text-foreground/[0.07] select-none sm:text-[13rem] dark:text-foreground/[0.1]"
          >
            {code}
          </motion.p>
          <motion.div
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 16, delay: 0.15 }}
            className="absolute inset-0 grid place-items-center"
          >
            <Mascot mood={mood} size={150} />
          </motion.div>
        </div>

        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl"
        >
          {title}
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.38 }}
          className="mt-3 max-w-md font-serif text-lg text-muted-foreground italic"
        >
          {text}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.46 }}
          className="mt-7 flex flex-wrap items-center justify-center gap-3"
        >
          {primary.href ? (
            <Link
              href={primary.href}
              className={`${btn} bg-primary text-primary-foreground shadow-[0_12px_28px_-12px_var(--primary)]`}
            >
              {primary.label}
            </Link>
          ) : (
            <button
              onClick={primary.onClick}
              className={`${btn} bg-primary text-primary-foreground shadow-[0_12px_28px_-12px_var(--primary)]`}
            >
              {primary.label}
            </button>
          )}
          {secondary && (
            <Link href={secondary.href} className={`${btn} border border-border bg-card text-foreground/80`}>
              {secondary.label}
            </Link>
          )}
        </motion.div>
      </div>
    </main>
  );
}
