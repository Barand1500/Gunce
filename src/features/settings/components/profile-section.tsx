"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { AvatarArt } from "@/components/avatars/avatar-art";
import { useAvatarId } from "@/components/avatars/avatar-registry";
import {
  ANIMAL_AVATARS,
  FORMAL_AVATARS,
  HUMAN_AVATARS,
  avatarById,
  type AvatarSpec,
} from "@/components/avatars/presets";
import { ROLE_LABEL } from "@/components/shell/profile-menu";
import { useShell } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useProfile } from "@/stores/profile";
import { Section, useSaveInk } from "./parts";

const SHELVES: { id: string; label: string; items: AvatarSpec[] }[] = [
  { id: "insan", label: "İnsanlar", items: HUMAN_AVATARS },
  { id: "hayvan", label: "Hayvanlar", items: ANIMAL_AVATARS },
  { id: "resmi", label: "Resmî", items: FORMAL_AVATARS },
];

/** Ayarlar › Profil: büyük portre + küçük avatar rafı. Seçim anında uygulanır. */
export function ProfileSection() {
  const { viewer } = useShell();
  const current = useAvatarId(viewer.name);
  const setAvatar = useProfile((s) => s.setAvatar);
  const mark = useSaveInk((s) => s.mark);
  const spec = avatarById(current);
  const [shelf, setShelf] = useState(() => SHELVES.find((s) => s.items.some((a) => a.id === current))?.id ?? "insan");
  const items = SHELVES.find((s) => s.id === shelf)!.items;
  const [first, ...rest] = viewer.name.split(" ");

  return (
    <div>
      {/* Portre */}
      <div className="flex flex-col items-start gap-6 pb-10 sm:flex-row sm:items-center sm:gap-10">
        <div className="relative">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={current ?? "none"}
              initial={{ opacity: 0, scale: 0.9, rotate: -6 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.95, rotate: 4 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              className="size-36 overflow-hidden rounded-full sm:size-44"
            >
              {spec ? (
                <AvatarArt spec={spec} className="size-full" />
              ) : (
                <Avatar name={viewer.name} size="2xl" className="size-full" />
              )}
            </motion.div>
          </AnimatePresence>
          {/* Mürekkep halka */}
          <span aria-hidden className="pointer-events-none absolute -inset-2 rounded-full border border-border" />
        </div>
        <div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-muted-foreground uppercase">
            {ROLE_LABEL[viewer.role]}
          </p>
          <h3 className="mt-2 font-serif text-5xl leading-[0.95] tracking-tight sm:text-6xl">
            {first}
            <br />
            <span className="text-muted-foreground italic">{rest.join(" ")}</span>
          </h3>
          <p className="mt-3 font-serif text-lg text-muted-foreground italic">
            {spec ? (
              <>
                bugün <span className="text-foreground not-italic">“{spec.name}”</span> gibi görünüyorsun.
              </>
            ) : (
              "Henüz bir avatar seçmedin."
            )}
          </p>
        </div>
      </div>

      <Section num="1.1" title="Avatar" note="Ekip seni her yerde bu yüzle görür." className="border-t! pt-8!">
        {/* Raf sekmeleri: yalnızca yazı */}
        <div className="mb-4 flex items-baseline gap-5" role="tablist" aria-label="Avatar grupları">
          {SHELVES.map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={shelf === s.id}
              onClick={() => setShelf(s.id)}
              className={cn(
                "relative pb-1 font-serif text-lg transition-colors",
                shelf === s.id ? "text-foreground" : "text-muted-foreground italic hover:text-foreground",
              )}
            >
              {s.label}
              <span className="ml-1 font-mono text-[10px] text-muted-foreground not-italic">{s.items.length}</span>
              {shelf === s.id && (
                <motion.span layoutId="avatar-shelf-ink" className="absolute inset-x-0 -bottom-px h-px bg-foreground" />
              )}
            </button>
          ))}
        </div>

        {/* Raf: yatay, küçük avatarlar */}
        <div className="-mx-1 flex scrollbar-none gap-3 overflow-x-auto px-1 pt-2 pb-3">
          {items.map((a, i) => {
            const on = a.id === current;
            return (
              <motion.button
                key={a.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.025, duration: 0.25 }}
                whileHover={{ y: -3 }}
                onClick={() => {
                  if (on) return;
                  setAvatar(viewer.name, a.id);
                  mark();
                }}
                aria-label={a.name}
                aria-pressed={on}
                className="group flex shrink-0 flex-col items-center gap-1.5"
              >
                <span
                  className={cn(
                    "block size-15 overflow-hidden rounded-full transition-shadow",
                    on
                      ? "ring-2 ring-foreground ring-offset-[3px] ring-offset-background"
                      : "opacity-85 ring-1 ring-border group-hover:opacity-100",
                  )}
                >
                  <AvatarArt spec={a} className="size-full" />
                </span>
                <span
                  className={cn(
                    "font-serif text-[0.85rem] transition-colors",
                    on ? "text-foreground" : "text-muted-foreground italic",
                  )}
                >
                  {a.name}
                </span>
              </motion.button>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
