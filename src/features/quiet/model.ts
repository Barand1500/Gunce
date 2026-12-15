import { firstName } from "@/lib/format";
import type { ChatThread, User } from "@/server/types";
import { DEFAULT_HOURS, offLine, shift, type WorkHours } from "./hours";

/** Bir konuşmaya yazarken sessiz saat durumu */
export type QuietInfo = {
  /** "Elif'in mesaisi 10:00'da bitti." / "Ekibin çoğu mesai dışında (5/7)." */
  line: string;
  /** Mesajın iletileceği an ve okunuşu ("yarın sabah 09:00'da") */
  next: Date;
  nextLabel: string;
  /** Kimin için (DM: ad, grup: "ekip") */
  who: string;
  group: boolean;
};

export const hoursOfUser = (hours: Record<string, WorkHours> | undefined, id: string) => hours?.[id] ?? DEFAULT_HOURS;

/**
 * DM: karşı taraf mesai dışındaysa. Grup: diğer üyelerin yarısından fazlası mesai dışındaysa
 * (sabah iletim, en geç başlayanın mesaisi başlayınca: herkes dönmüş olsun).
 */
export function quietFor(
  thread: ChatThread,
  viewerId: string,
  users: User[],
  hours: Record<string, WorkHours> | undefined,
  now: Date,
): QuietInfo | null {
  const others = thread.memberIds.filter((id) => id !== viewerId);
  if (!others.length) return null;
  const off = others
    .map((id) => ({ id, h: hoursOfUser(hours, id) }))
    .map((x) => ({ ...x, sh: shift(x.h, now) }))
    .filter((x) => !x.sh.on);

  if (thread.kind === "DM") {
    const o = off[0];
    if (!o) return null;
    const name = firstName(users.find((u) => u.id === o.id)?.name ?? "Karşı taraf");
    return { line: offLine(name, o.h, o.sh), next: o.sh.next, nextLabel: o.sh.nextLabel, who: name, group: false };
  }

  if (off.length * 2 <= others.length) return null;
  const latest = off.reduce((a, b) => (b.sh.next > a.sh.next ? b : a));
  return {
    line: off.length === others.length ? "Ekipte herkes mesai dışında." : `Ekibin çoğu mesai dışında (${off.length}/${others.length}).`,
    next: latest.sh.next,
    nextLabel: latest.sh.nextLabel,
    who: "ekip",
    group: true,
  };
}
