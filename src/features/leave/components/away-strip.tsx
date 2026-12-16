"use client";

import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { addDays, coversDay } from "../types";

type Away = { id: string; userId: string; start: string; end: string; part: "FULL" | "AM" | "PM"; pending?: boolean };

const WD = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};

/**
 * Kim yok: bu hafta ve gelecek hafta, gün gün kimin izinde olduğu. Yalnızca "izinde" bilgisi: tür yok.
 * Karar verebilen kişi bekleyen dilekçeleri kesik çizgili, soluk görür.
 */
export function AwayStrip({
  away,
  today,
  people,
  holidays,
  viewerId,
}: {
  away: Away[];
  today: string;
  people: { id: string; name: string }[];
  holidays: { day: string; name?: string; half?: boolean }[];
  viewerId: string;
}) {
  const t = parse(today);
  // Bu haftanın Pazartesi'si
  const monday = addDays(today, -((t.getDay() + 6) % 7));
  const weeks = [0, 1].map((w) => Array.from({ length: 7 }, (_, i) => addDays(monday, w * 7 + i)));
  const full = (id: string) => people.find((p) => p.id === id)?.name ?? "Biri";
  const name = (id: string) => (id === viewerId ? "Sen" : full(id));
  const hol = new Map(holidays.map((h) => [h.day, h]));
  const todayAway = away.filter((a) => !a.pending && coversDay(a, today));

  return (
    <section aria-labelledby="kim-yok">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="kim-yok" className="font-display text-lg font-semibold tracking-tight">
          Kim yok
        </h2>
        <p className="text-sm text-muted-foreground">
          {todayAway.length
            ? `Bugün ${todayAway.map((a) => name(a.userId).split(" ")[0]).join(", ")} izinde`
            : "Bugün herkes burada"}
        </p>
      </div>
      <div className="mt-3 space-y-2">
        {weeks.map((days, w) => (
          <div key={w} className="grid grid-cols-7 gap-1">
            {days.map((day) => {
              const d = parse(day);
              const weekend = d.getDay() === 0 || d.getDay() === 6;
              const h = hol.get(day);
              const who = away.filter((a) => coversDay(a, day) && !(weekend && a.part === "FULL"));
              const isToday = day === today;
              const past = day < today;
              return (
                <div
                  key={day}
                  title={h ? (h.name ?? "Resmî tatil") : undefined}
                  className={cn(
                    "flex min-h-[4.75rem] flex-col items-center rounded-xl px-0.5 pt-1.5 pb-2 transition-colors",
                    isToday ? "bg-primary/10" : weekend || (h && !h.half) ? "bg-muted/45" : "bg-muted/20",
                    past && "opacity-55",
                  )}
                >
                  <span className={cn("text-[11px] text-muted-foreground", isToday && "font-medium text-primary")}>
                    {WD[d.getDay()]}
                  </span>
                  <span className={cn("text-sm font-medium tabular-nums", isToday && "text-primary")}>
                    {d.getDate()}
                  </span>
                  <div className="mt-1 flex flex-wrap justify-center -space-x-1.5">
                    {h && !h.half && !weekend ? (
                      <span className="text-sm" aria-label={h.name ?? "Resmî tatil"}>
                        🎈
                      </span>
                    ) : (
                      who.slice(0, 3).map((a) => (
                        <span
                          key={a.id}
                          title={`${name(a.userId)}${a.pending ? " · izin bekliyor" : " izinde"}${a.part === "AM" ? " (sabah)" : a.part === "PM" ? " (öğleden sonra)" : ""}`}
                          className={cn(
                            "rounded-full ring-2 ring-background",
                            a.pending && "opacity-50 outline-1 outline-offset-1 outline-chart-5 outline-dashed",
                          )}
                        >
                          <Avatar name={full(a.userId)} size="xs" />
                        </span>
                      ))
                    )}
                    {who.length > 3 && !h && (
                      <span className="grid size-6 place-items-center rounded-full bg-muted text-[10px] font-medium ring-2 ring-background">
                        +{who.length - 3}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
