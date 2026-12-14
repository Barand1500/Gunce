"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ScheduleBlock } from "@/server/types";
import { dayKey } from "./time";
import { blockDiff, blockTime } from "@/features/audit/diff";
import { audit, auditLookup, auditRegister, personName } from "@/stores/audit";

/** Bloğun bilinen son hali (eklenen → store; sunucudaki → ad kayıt defteri + yama) */
const known = (s: Pick<State, "added" | "patches">, id: string): Partial<ScheduleBlock> | undefined => {
  const a = s.added.find((b) => b.id === id);
  if (a) return a;
  const base = auditLookup<ScheduleBlock>(id);
  return base ? { ...base, ...s.patches[id] } : undefined;
};
const entity = (id: string, b?: Partial<ScheduleBlock>) => ({
  type: "schedule" as const,
  id,
  name: b?.title || "Plan",
});

/**
 * Çizelgede kullanıcının yaptığı planlama: eklenen, değiştirilen ve silinen bloklar.
 * Yalnızca o güne aittir — gün değişince eski plan yok sayılır.
 * TODO(Aşama 1): `ScheduleBlock` tablosuna Server Action ile yazılacak.
 */
type State = {
  day: string;
  added: ScheduleBlock[];
  patches: Record<string, Partial<ScheduleBlock>>;
  removed: string[];
  add: (now: string, blocks: ScheduleBlock[]) => void;
  update: (now: string, id: string, patch: Partial<ScheduleBlock>) => void;
  remove: (now: string, id: string) => void;
  restore: (now: string, b: ScheduleBlock, wasAdded: boolean) => void;
};

/** Gün değiştiyse önceki günün planını temizleyerek başla */
const fresh = (s: State, now: string) =>
  s.day === dayKey(now) ? s : { ...s, day: dayKey(now), added: [], patches: {}, removed: [] };

export const useSchedulePlan = create<State>()(
  persist(
    (set, get) => ({
      day: "",
      added: [],
      patches: {},
      removed: [],
      add: (now, blocks) => {
        set((st) => {
          const s = fresh(st, now);
          return { day: s.day, patches: s.patches, removed: s.removed, added: [...s.added, ...blocks] };
        });
        if (blocks[0])
          audit("schedule.create", entity(blocks[0].id, blocks[0]), [
            `Kişi: ${[...new Set(blocks.map((b) => personName(b.userId).split(" ")[0]))].join(", ")}`,
            `Saat: ${blockTime(blocks[0])}`,
          ]);
      },
      update: (now, id, patch) => {
        const prev = known(get(), id);
        const details = blockDiff(prev, patch);
        if (details.length) audit("schedule.update", entity(id, { ...prev, ...patch }), details);
        set((st) => {
          const s = fresh(st, now);
          if (s.added.some((b) => b.id === id))
            return {
              day: s.day,
              patches: s.patches,
              removed: s.removed,
              added: s.added.map((b) => (b.id === id ? { ...b, ...patch } : b)),
            };
          return {
            day: s.day,
            added: s.added,
            removed: s.removed,
            patches: { ...s.patches, [id]: { ...s.patches[id], ...patch } },
          };
        });
      },
      remove: (now, id) => {
        const prev = known(get(), id);
        audit(
          "schedule.delete",
          entity(id, prev),
          prev?.start && prev.end ? [`Saat: ${blockTime(prev as ScheduleBlock)}`] : [],
        );
        set((st) => {
          const s = fresh(st, now);
          return {
            day: s.day,
            patches: s.patches,
            added: s.added.filter((b) => b.id !== id),
            removed: s.added.some((b) => b.id === id) ? s.removed : [...s.removed, id],
          };
        });
      },
      restore: (now, b, wasAdded) => {
        audit("schedule.restore", entity(b.id, b), ["Silme geri alındı"]);
        set((st) => {
          const s = fresh(st, now);
          return wasAdded
            ? { day: s.day, patches: s.patches, removed: s.removed, added: [...s.added, b] }
            : { day: s.day, patches: s.patches, added: s.added, removed: s.removed.filter((x) => x !== b.id) };
        });
      },
    }),
    { name: "gunce-schedule", skipHydration: true },
  ),
);

/** Sunucudaki bloklar + bugünkü planlama değişiklikleri */
export function useMergedSchedule(server: ScheduleBlock[], now: string) {
  const { day, added, patches, removed } = useSchedulePlan();
  useEffect(() => auditRegister(server), [server]);
  if (day !== dayKey(now)) return server;
  return [...server.filter((b) => !removed.includes(b.id)).map((b) => ({ ...b, ...patches[b.id] })), ...added];
}
