"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type SubmitState = "idle" | "loading" | "success";

/** Durumuna göre içeriği değişen buton: metin → nokta animasyonu → onay işareti. */
export function SubmitButton({
  state,
  children,
  className,
  ...props
}: React.ComponentProps<typeof Button> & { state: SubmitState }) {
  return (
    <Button
      type="submit"
      size="lg"
      disabled={state !== "idle"}
      className={cn("w-full disabled:opacity-100", state === "success" && "bg-success", className)}
      {...props}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {state === "idle" && (
          <motion.span
            key="idle"
            className="flex items-center gap-2"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            {children}
            <ArrowRight className="transition-transform duration-300 group-hover/btn:translate-x-1" />
          </motion.span>
        )}
        {state === "loading" && (
          <motion.span
            key="loading"
            className="flex items-center gap-1.5"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            aria-label="Bekleniyor"
          >
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="size-1.5 rounded-full bg-current"
                animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.12 }}
              />
            ))}
          </motion.span>
        )}
        {state === "success" && (
          <motion.svg
            key="success"
            viewBox="0 0 24 24"
            className="size-6!"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 18 }}
          >
            <motion.path
              d="M5 12.5l4.5 4.5L19 7.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.4, delay: 0.1 }}
            />
          </motion.svg>
        )}
      </AnimatePresence>
    </Button>
  );
}
