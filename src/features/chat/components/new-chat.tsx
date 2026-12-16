"use client";

import { ChevronRight, Search, UsersRound } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Sheet } from "@/components/ui/sheet";
import type { ChatData } from "@/server/repo";
import type { PresenceStatus } from "@/server/types";
import { PresenceDot } from "./thread-list";

const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "");
const RANK: Record<PresenceStatus, number> = { ONLINE: 0, IDLE: 1, OFFLINE: 2 };

/**
 * Yeni sohbet: bir kişi seç, birebir konuşma açılsın (varsa olanı açılır).
 * En üstte grup kurma yolu; çevrimiçi olanlar önce.
 */
export function NewChatSheet({
  open,
  onClose,
  data,
  onPick,
  onGroup,
}: {
  open: boolean;
  onClose: () => void;
  data: ChatData;
  onPick: (userId: string) => void;
  onGroup: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Yeni sohbet" className="lg:max-w-md">
      {open && <Picker data={data} onPick={onPick} onGroup={onGroup} />}
    </Sheet>
  );
}

function Picker({ data, onPick, onGroup }: { data: ChatData; onPick: (id: string) => void; onGroup: () => void }) {
  const [q, setQ] = useState("");
  const n = norm(q.trim());
  const statusOf = (id: string) => data.presence.find((p) => p.userId === id)?.status ?? "OFFLINE";
  const people = data.users
    .filter((u) => u.id !== data.viewer.id)
    .filter((u) => !n || norm(u.name).includes(n) || norm(u.title ?? "").includes(n))
    .sort((a, b) => RANK[statusOf(a.id)] - RANK[statusOf(b.id)] || a.name.localeCompare(b.name, "tr"));

  return (
    <div className="flex flex-col gap-3 px-5 pb-5">
      <label className="flex h-10 items-center gap-2.5 rounded-full border border-border bg-background px-4 text-sm focus-within:border-primary/50">
        <Search className="size-4 text-muted-foreground" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && people[0]) onPick(people[0].id);
          }}
          placeholder="Kime yazacaksın?"
          className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground focus-visible:outline-none"
        />
      </label>

      <div className="-mx-2 max-h-[min(26rem,60dvh)] overflow-y-auto">
        {!n && (
          <button
            type="button"
            onClick={onGroup}
            className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-muted"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <UsersRound className="size-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">Grup kur</span>
              <span className="block text-xs text-muted-foreground">Birkaç kişiyle aynı konuşmada</span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
        )}
        {people.map((u) => {
          const s = statusOf(u.id);
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => onPick(u.id)}
              className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-muted"
            >
              <span className="relative">
                <Avatar name={u.name} size="md" />
                <PresenceDot status={s} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{u.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{u.title}</span>
              </span>
              {s !== "OFFLINE" && (
                <span className="shrink-0 text-[11px] text-muted-foreground">{s === "ONLINE" ? "çevrimiçi" : "uzakta"}</span>
              )}
            </button>
          );
        })}
        {people.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">Eşleşen kişi yok.</p>}
      </div>
    </div>
  );
}
