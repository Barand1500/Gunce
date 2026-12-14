"use client";

import { History } from "lucide-react";
import { useMemo } from "react";
import { Avatar } from "@/components/ui/avatar";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/lib/utils";
import { useAudit } from "@/stores/audit";
import { ICON, VERB, dayHeader, timeOf, toneOf } from "../describe";

type Props = {
  /** Bu kayıtlara ait değişiklikler (görev, proje ve projenin görevleri, kişi…) */
  ids?: string[];
  /** Bu kişinin yaptıkları da dahil edilsin */
  actorId?: string;
  limit?: number;
  now: string;
  /** Görev ayrıntısında kayıt adını tekrar yazma */
  hideName?: boolean;
  empty?: string;
  className?: string;
};

/** Kısa geçmiş listesi — görev ayrıntısı, proje ve kişi sayfalarında "Son değişiklikler". */
export function AuditMini({
  ids,
  actorId,
  limit = 5,
  now,
  hideName,
  empty = "Henüz değişiklik yok.",
  className,
}: Props) {
  const entries = useAudit((s) => s.entries);
  const people = useAudit((s) => s.people);
  const clock = useNow(now);
  const key = ids?.join(",") ?? "";

  const list = useMemo(() => {
    const set = new Set(key ? key.split(",") : []);
    return entries.filter((e) => set.has(e.entity.id) || (actorId && e.actorId === actorId)).slice(0, limit);
  }, [entries, key, actorId, limit]);

  if (!list.length)
    return (
      <p className={cn("flex items-center gap-2 text-sm text-muted-foreground", className)}>
        <History className="size-4" /> {empty}
      </p>
    );

  return (
    <ol
      className={cn(
        "relative space-y-3 before:absolute before:top-2 before:bottom-2 before:left-3 before:w-px before:bg-border",
        className,
      )}
      data-audit-mini
    >
      {list.map((e) => {
        const actor = people[e.actorId] ?? "Bilinmeyen kişi";
        const Icon = ICON[e.entity.type];
        const day = dayHeader(e.at, clock);
        return (
          <li key={e.id} className="relative flex gap-3">
            <span className="relative shrink-0">
              <Avatar name={actor} size="xs" className="ring-2 ring-card" />
              <span
                className={cn(
                  "absolute -right-1.5 -bottom-1 grid size-3.5 place-items-center rounded-full ring-2 ring-card",
                  toneOf(e.action),
                )}
              >
                <Icon className="size-2" />
              </span>
            </span>
            <div className="min-w-0 flex-1 text-sm leading-snug">
              <p>
                <span className="font-medium">{actor.split(" ")[0]}</span>{" "}
                <span className="text-muted-foreground">{VERB[e.action]}</span>
                {!hideName && <span className="font-medium"> · {e.entity.name}</span>}
              </p>
              {e.details.length > 0 && (
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground" title={e.details.join(" · ")}>
                  {e.details.join(" · ")}
                </p>
              )}
              <p className="mt-0.5 text-[11px] text-muted-foreground/80 tabular-nums">
                {day === "Bugün" ? "" : `${day} · `}
                {timeOf(e.at)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
