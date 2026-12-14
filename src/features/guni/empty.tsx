"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { Mascot, type Mood } from "@/features/tour/mascot";
import { cn } from "@/lib/utils";

type Action = { label: string; href?: string; onClick?: () => void };

/**
 * Boş / hata durumları için Güni. Her durumda farklı bir ruh hâli:
 * uyuyor (bildirim yok), büyüteçle arıyor (sonuç yok), kayboldu (404), keyif (iş yok)…
 */
export function GuniEmpty({
  mood = "happy",
  title,
  text,
  action,
  size = "md",
  className,
}: {
  mood?: Mood;
  title: string;
  text?: React.ReactNode;
  action?: Action;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const px = size === "sm" ? 64 : size === "lg" ? 150 : 96;
  const btn =
    "mt-4 inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_10px_24px_-12px_var(--primary)] transition-transform hover:-translate-y-0.5 active:translate-y-0";

  return (
    <div className={cn("flex flex-col items-center px-6 text-center", size === "sm" ? "py-6" : "py-10", className)}>
      <motion.div
        initial={{ scale: 0.6, opacity: 0, y: 8 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
      >
        <Mascot mood={mood} size={px} />
      </motion.div>
      <motion.p
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12 }}
        className={cn(
          "font-display font-semibold tracking-tight",
          size === "lg" ? "mt-5 text-3xl" : size === "sm" ? "mt-2 text-sm" : "mt-3 text-base",
        )}
      >
        {title}
      </motion.p>
      {text && (
        <motion.p
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className={cn(
            "mx-auto max-w-sm text-muted-foreground",
            size === "lg" ? "mt-2 text-base" : "mt-1 text-xs leading-relaxed",
          )}
        >
          {text}
        </motion.p>
      )}
      {action &&
        (action.href ? (
          <Link href={action.href} onClick={action.onClick} className={btn}>
            {action.label}
          </Link>
        ) : (
          <button onClick={action.onClick} className={btn}>
            {action.label}
          </button>
        ))}
    </div>
  );
}
