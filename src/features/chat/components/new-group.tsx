"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Search, X } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Sheet } from "@/components/ui/sheet";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ChatData } from "@/server/repo";
import type { ChatThread } from "@/server/types";
import { GROUP_COLORS, GROUP_EMOJIS, useChat } from "../store";
import { GroupMark } from "./thread-list";

const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Yeni grup: ad, simge, renk, üyeler. Oluşturulunca listeye eklenir ve açılır. */
export function NewGroupSheet({
  open,
  onClose,
  data,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  data: ChatData;
  onCreated: (id: string) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Yeni grup" className="lg:max-w-lg">
      {/* Her açılışta temiz form */}
      {open && <Form data={data} onClose={onClose} onCreated={onCreated} />}
    </Sheet>
  );
}

function Form({ data, onClose, onCreated }: { data: ChatData; onClose: () => void; onCreated: (id: string) => void }) {
  const addGroup = useChat((s) => s.addGroup);
  const setPinned = useChat((s) => s.setPinned);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState(GROUP_EMOJIS[0]);
  const [color, setColor] = useState("sunset");
  const [members, setMembers] = useState<string[]>([]);
  const [pin, setPin] = useState(false);
  const [q, setQ] = useState("");

  const people = data.users.filter((u) => u.id !== data.viewer.id);
  const n = norm(q.trim());
  const shown = people.filter((u) => !n || norm(u.name).includes(n) || norm(u.title ?? "").includes(n));
  const ready = name.trim().length > 0 && members.length > 0;

  const toggle = (id: string) => setMembers((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));

  const create = () => {
    if (!ready) return;
    const thread: ChatThread = {
      id: `g-local-${Date.now()}`,
      kind: "GROUP",
      name: name.trim().slice(0, 40),
      memberIds: [data.viewer.id, ...members],
      emoji,
      color,
    };
    addGroup(thread);
    if (pin) setPinned(thread.id, true);
    onClose();
    onCreated(thread.id);
  };

  return (
    <div className="flex flex-col gap-5 px-5 pb-5">
      {/* Önizleme + ad */}
      <div className="flex items-center gap-4">
        <motion.div key={emoji + color} initial={{ scale: 0.8, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}>
          <GroupMark emoji={emoji} color={color} className="size-16 text-3xl" />
        </motion.div>
        <label className="flex-1">
          <span className="text-xs font-medium text-muted-foreground">Grup adı</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="Örn. Kasa Pro ekibi"
            className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/50 focus-visible:outline-none"
          />
        </label>
      </div>

      {/* Simge ve renk */}
      <div className="space-y-2.5">
        <p className="text-xs font-medium text-muted-foreground">Simge ve renk</p>
        <div className="scrollbar-none -mx-1 flex gap-1 overflow-x-auto px-1 py-0.5">
          {GROUP_EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setEmoji(e)}
              aria-pressed={emoji === e}
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl text-xl transition",
                emoji === e ? "bg-primary/12 ring-2 ring-primary ring-inset" : "hover:bg-muted",
              )}
            >
              {e}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {Object.entries(GROUP_COLORS).map(([k, bg]) => (
            <button
              key={k}
              type="button"
              onClick={() => setColor(k)}
              aria-label={`Renk: ${k}`}
              aria-pressed={color === k}
              className={cn(
                "grid size-8 place-items-center rounded-full ring-offset-2 ring-offset-card transition",
                color === k && "ring-2 ring-foreground",
              )}
              style={{ background: bg }}
            >
              {color === k && <Check className="size-4 text-white" strokeWidth={3} />}
            </button>
          ))}
        </div>
      </div>

      {/* Üyeler */}
      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between">
          <p className="text-xs font-medium text-muted-foreground">Kişiler</p>
          <span className="font-mono text-[11px] text-muted-foreground">{members.length} seçili</span>
        </div>

        {/* Seçilenler */}
        <div className="flex min-h-9 flex-wrap gap-1.5">
          <AnimatePresence initial={false}>
            {members.map((id) => {
              const u = data.users.find((x) => x.id === id);
              if (!u) return null;
              return (
                <motion.button
                  key={id}
                  layout
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  type="button"
                  onClick={() => toggle(id)}
                  className="flex h-8 items-center gap-1.5 rounded-full bg-muted py-1 pr-2 pl-1 text-xs font-medium"
                >
                  <Avatar name={u.name} size="xs" />
                  {firstName(u.name)}
                  <X className="size-3 text-muted-foreground" />
                </motion.button>
              );
            })}
          </AnimatePresence>
          {members.length === 0 && <span className="self-center text-xs text-muted-foreground">En az bir kişi seç.</span>}
        </div>

        <label className="flex h-10 items-center gap-2.5 rounded-full border border-border bg-background px-4 text-sm focus-within:border-primary/50">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Kişi ara"
            className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground focus-visible:outline-none"
          />
        </label>

        <div className="max-h-56 space-y-0.5 overflow-y-auto">
          {shown.map((u) => {
            const on = members.includes(u.id);
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => toggle(u.id)}
                aria-pressed={on}
                className={cn("flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors", on ? "bg-primary/8" : "hover:bg-muted")}
              >
                <Avatar name={u.name} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{u.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{u.title}</span>
                </span>
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-full border transition",
                    on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                  )}
                >
                  {on && <Check className="size-3" strokeWidth={3} />}
                </span>
              </button>
            );
          })}
          {shown.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">Eşleşen kişi yok.</p>}
        </div>
      </div>

      {/* Alt */}
      <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} className="size-4 accent-[var(--primary)]" />
          Üste sabitle
        </label>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-full px-4 text-sm font-medium text-muted-foreground hover:text-foreground">
            Vazgeç
          </button>
          <button
            type="button"
            onClick={create}
            disabled={!ready}
            className="h-10 rounded-full px-5 text-sm font-semibold text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)] transition-opacity disabled:opacity-40 disabled:shadow-none"
            style={{ background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" }}
          >
            Grubu oluştur
          </button>
        </div>
      </div>
    </div>
  );
}
