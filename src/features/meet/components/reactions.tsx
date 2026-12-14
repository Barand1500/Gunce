"use client";

import { AnimatePresence, motion } from "motion/react";
import { useMeetStore } from "../store";

/** Uçan tepkiler — girişteki balonlar gibi süzülerek yükselir, hafifçe salınır ve solar. */
export function ReactionsLayer() {
  const reactions = useMeetStore((s) => s.reactions);
  const people = useMeetStore((s) => s.room?.participants);
  const mySid = useMeetStore((s) => s.sid);

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      <AnimatePresence>
        {reactions.map((r) => {
          const who = people?.find((p) => p.sid === r.sid);
          const sway = (r.id % 2 ? 1 : -1) * (14 + (r.id % 5) * 4);
          return (
            <motion.div
              key={r.id}
              className="absolute bottom-24 flex flex-col items-center"
              style={{ left: `${r.x}%` }}
              initial={{ y: 40, opacity: 0, scale: 0.5 }}
              animate={{ y: "-62vh", opacity: [0, 1, 1, 0], scale: [0.5, 1.15, 1, 0.9], x: [0, sway, -sway * 0.6, sway * 0.4] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 4, ease: "easeOut", times: [0, 0.15, 0.75, 1] }}
            >
              <span className="text-5xl drop-shadow-[0_8px_16px_rgb(0_0_0/0.45)] sm:text-6xl">{r.emoji}</span>
              {who && (
                <span className="mt-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-[var(--meet-ink)] backdrop-blur">
                  {r.sid === mySid ? "Sen" : who.name.split(" ")[0]}
                </span>
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
