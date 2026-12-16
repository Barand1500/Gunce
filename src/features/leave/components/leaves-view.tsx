"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Layers, PenLine, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useModule } from "@/components/shell/shell-context";
import { dative } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { LeavesData } from "@/server/repo";
import { audit } from "@/stores/audit";
import { useWorkspace } from "@/stores/workspace";
import { cancelLeave, decideLeave, requestLeave, setAllowance } from "../actions";
import { daysLabel, kindOf, rangeLabel, type Leave } from "../types";
import { AwayStrip } from "./away-strip";
import { LeaveStamp, Petition } from "./petition";
import { MyPiggy, TeamPiggies, type Piggy } from "./piggy";
import { RequestSheet } from "./request-sheet";

const QUICK = ["O hafta teslim var", "Bir hafta sonrasına alabilir miyiz?", "Konuşalım"];

/** Onay / geri çevir: geri çevirirken kısa not zorunlu */
export function DecisionBar({
  onDecide,
  compact,
}: {
  onDecide: (decision: "APPROVED" | "REJECTED", note?: string) => Promise<boolean>;
  compact?: boolean;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (d: "APPROVED" | "REJECTED") => {
    setBusy(true);
    const ok = await onDecide(d, d === "REJECTED" ? note.trim() : undefined);
    setBusy(false);
    if (ok) {
      setRejecting(false);
      setNote("");
    }
  };
  if (rejecting)
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setNote(q)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs transition-colors",
                note === q
                  ? "border-primary bg-primary/10"
                  : "border-[var(--paper-line)] hover:bg-[var(--paper-line)]/40",
              )}
            >
              {q}
            </button>
          ))}
        </div>
        <textarea
          autoFocus
          value={note}
          maxLength={300}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="Neden? Kısa bir not yaz"
          className="w-full resize-none rounded-xl border border-[var(--paper-line)] bg-transparent px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setRejecting(false)}>
            Vazgeç
          </Button>
          <Button size="sm" variant="outline" disabled={!note.trim() || busy} onClick={() => go("REJECTED")}>
            Geri çevir
          </Button>
        </div>
      </div>
    );
  return (
    <div className={cn("flex gap-2", compact ? "justify-end" : "justify-end")}>
      <Button variant="ghost" size="sm" onClick={() => setRejecting(true)} disabled={busy}>
        <X /> Geri çevir
      </Button>
      <Button size="sm" onClick={() => go("APPROVED")} disabled={busy}>
        <Check /> Onayla
      </Button>
    </div>
  );
}

export function LeavesView({ data, initialId }: { data: LeavesData; initialId?: string }) {
  const toast = useWorkspace((s) => s.toast);
  const onay = useModule("onay");
  const ro = data.viewOnly;
  const [leaves, setLeaves] = useState<Leave[]>(data.leaves);
  const [pendingIds, setPendingIds] = useState<string[]>(data.pending.map((l) => l.id));
  const [fresh, setFresh] = useState<string[]>([]);
  const [piggies, setPiggies] = useState<Piggy[]>(data.piggies);
  const [away, setAway] = useState(data.away);
  const [writing, setWriting] = useState(false);
  const [openId, setOpenId] = useState<string | null>(
    initialId && data.leaves.some((l) => l.id === initialId) && !data.pending.some((l) => l.id === initialId)
      ? initialId
      : null,
  );

  const me = data.viewer;
  const decider = me.role !== "EMPLOYEE";
  const person = (id: string) => data.people.find((p) => p.id === id);
  const nameOf = (id?: string) => (id ? (person(id)?.name ?? data.names[id] ?? "") : "");
  const myPiggy = piggies.find((p) => p.userId === me.id) ?? null;
  const mine = leaves.filter((l) => l.userId === me.id);
  const others = leaves.filter((l) => l.userId !== me.id && !pendingIds.includes(l.id));
  const pending = pendingIds.map((id) => leaves.find((l) => l.id === id)).filter((l): l is Leave => !!l);
  const waiting = pending.filter((l) => l.status === "PENDING").length;
  const todayAway = away.filter((a) => !a.pending && a.start <= data.today && a.end >= data.today);
  const opened = leaves.find((l) => l.id === openId) ?? null;

  // Bildirimden gelinen dilekçe: karar bekleyenlerdeyse oraya kaydır, değilse kâğıdı aç
  const scrolled = useRef(false);
  useEffect(() => {
    if (scrolled.current || !initialId || !pendingIds.includes(initialId)) return;
    scrolled.current = true;
    document.getElementById(`dilekce-${initialId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [initialId, pendingIds]);

  const to = (l: Leave) =>
    l.decidedById && l.decidedById !== l.userId
      ? nameOf(l.decidedById)
      : l.userId === me.id
        ? (data.approverName ?? (me.role === "OWNER" ? "" : undefined))
        : me.name;

  const replace = (next: Leave) => setLeaves((ls) => ls.map((l) => (l.id === next.id ? next : l)));

  const decide = async (l: Leave, decision: "APPROVED" | "REJECTED", note?: string) => {
    const r = await decideLeave({ id: l.id, decision, note }).catch(() => null);
    if (!r) return (toast("Bağlantı koptu, tekrar dene", "info"), false);
    if (!r.ok) return (toast(r.error, "info"), false);
    replace(r.leave);
    setFresh((f) => [...f, l.id]);
    if (decision === "APPROVED")
      setAway((a) => [
        ...a.filter((x) => x.id !== l.id),
        { id: l.id, userId: l.userId, start: l.start, end: l.end, part: l.part },
      ]);
    else setAway((a) => a.filter((x) => x.id !== l.id));
    if (l.kind === "ANNUAL")
      setPiggies((ps) =>
        ps.map((p) =>
          p.userId !== l.userId
            ? p
            : decision === "APPROVED"
              ? {
                  ...p,
                  used: p.used + l.days,
                  pending: Math.max(0, p.pending - l.days),
                  left: Math.max(0, p.left - l.days),
                }
              : { ...p, pending: Math.max(0, p.pending - l.days) },
        ),
      );
    audit(
      decision === "APPROVED" ? "leave.approve" : "leave.reject",
      { type: "leave", id: l.id, name: nameOf(l.userId) },
      [`${kindOf(l.kind).label} · ${rangeLabel(l)} · ${daysLabel(l.days)}`, ...(note ? [`Not: “${note}”`] : [])],
    );
    toast(
      decision === "APPROVED" ? `${nameOf(l.userId).split(" ")[0]} için izin onaylandı 🌴` : "Dilekçe geri çevrildi",
      decision === "APPROVED" ? "success" : "info",
    );
    // Damga vurulduktan biraz sonra kâğıt "Ekibin izinleri"ne iner
    setTimeout(() => setPendingIds((ids) => ids.filter((x) => x !== l.id)), 2600);
    return true;
  };

  const send: React.ComponentProps<typeof RequestSheet>["onSend"] = async (v) => {
    const r = await requestLeave(v).catch(() => null);
    if (!r) return (toast("Bağlantı koptu, tekrar dene", "info"), false);
    if (!r.ok) return (toast(r.error, "info"), false);
    setLeaves((ls) => [r.leave, ...ls]);
    setAway((a) => [
      ...a,
      {
        id: r.leave.id,
        userId: me.id,
        start: r.leave.start,
        end: r.leave.end,
        part: r.leave.part,
        pending: r.leave.status === "PENDING",
      },
    ]);
    if (r.leave.kind === "ANNUAL")
      setPiggies((ps) =>
        ps.map((p) =>
          p.userId !== me.id
            ? p
            : r.leave.status === "APPROVED"
              ? { ...p, used: p.used + r.leave.days, left: Math.max(0, p.left - r.leave.days) }
              : { ...p, pending: p.pending + r.leave.days },
        ),
      );
    audit("leave.request", { type: "leave", id: r.leave.id, name: me.name }, [
      `${kindOf(r.leave.kind).label} · ${rangeLabel(r.leave)} · ${daysLabel(r.leave.days)}`,
    ]);
    toast(
      r.leave.status === "APPROVED"
        ? "İznin takvime işlendi 🌴"
        : data.approverName
          ? `Dilekçen ${dative(data.approverName.split(" ")[0])} gitti ✉️`
          : "Dilekçen gönderildi ✉️",
      "success",
    );
    return true;
  };

  const cancel = async (l: Leave) => {
    const r = await cancelLeave(l.id).catch(() => null);
    if (!r) return toast("Bağlantı koptu, tekrar dene", "info");
    if (!r.ok) return toast(r.error, "info");
    replace(r.leave);
    setAway((a) => a.filter((x) => x.id !== l.id));
    if (l.kind === "ANNUAL")
      setPiggies((ps) =>
        ps.map((p) =>
          p.userId !== me.id
            ? p
            : l.status === "APPROVED"
              ? { ...p, used: Math.max(0, p.used - l.days), left: Math.min(p.allowance, p.left + l.days) }
              : { ...p, pending: Math.max(0, p.pending - l.days) },
        ),
      );
    audit("leave.cancel", { type: "leave", id: l.id, name: me.name }, [`${rangeLabel(l)} · ${daysLabel(l.days)}`]);
    toast("Dilekçen geri çekildi", "info");
  };

  const saveAllowance = async (userId: string, days: number) => {
    const r = await setAllowance({ userId, days }).catch(() => null);
    if (!r) return (toast("Bağlantı koptu, tekrar dene", "info"), false);
    if (!r.ok) return (toast(r.error, "info"), false);
    const prev = piggies.find((p) => p.userId === userId)?.allowance;
    setPiggies((ps) =>
      ps.map((p) => (p.userId === userId ? { ...p, allowance: days, left: Math.max(0, days - p.used) } : p)),
    );
    audit("leave.allowance", { type: "leave", id: userId, name: nameOf(userId) }, [
      `Yıllık hak: ${prev} → ${days} gün`,
    ]);
    toast("Yıllık hak güncellendi", "success");
    return true;
  };

  const canCancel = (l: Leave) =>
    !ro && l.userId === me.id && (l.status === "PENDING" || (l.status === "APPROVED" && l.start > data.today));

  /* ─── Başlık ─── */
  const subtitle = decider
    ? [
        todayAway.length ? `Bugün ${todayAway.length} kişi izinde` : "Bugün herkes burada",
        waiting ? `${waiting} dilekçe seni bekliyor` : null,
      ]
    : [
        myPiggy ? `Kumbaranda ${String(myPiggy.left).replace(".", ",")} gün var` : null,
        mine.some((l) => l.status === "PENDING")
          ? `${mine.filter((l) => l.status === "PENDING").length} dilekçen bekliyor`
          : null,
      ];

  return (
    <div className="pb-10">
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-end sm:justify-between lg:pt-0"
      >
        <div>
          <h1 className="font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.75rem]">
            İzinler
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle.filter(Boolean).join(" · ")}</p>
        </div>
        {!ro && (
          <Button onClick={() => setWriting(true)} className="self-start sm:self-auto">
            <PenLine /> Dilekçe yaz
          </Button>
        )}
      </motion.header>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem] xl:gap-14">
        <div className="min-w-0 space-y-10">
          {/* Karar bekleyenler */}
          {decider && pending.length > 0 && (
            <section aria-labelledby="bekleyen-baslik">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id="bekleyen-baslik" className="font-display text-lg font-semibold tracking-tight">
                  Seni bekleyen dilekçeler
                </h2>
                {onay && waiting > 1 && (
                  <Link
                    href="/onay?tur=izin"
                    className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                  >
                    <Layers className="size-4" /> Onay masasında aç
                  </Link>
                )}
              </div>
              <div className="mt-4 grid gap-5 xl:grid-cols-2">
                <AnimatePresence initial={false}>
                  {pending.map((l) => (
                    <motion.div
                      key={l.id}
                      id={`dilekce-${l.id}`}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 24, scale: 0.97 }}
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    >
                      <Petition
                        leave={l}
                        name={nameOf(l.userId)}
                        to={to(l)}
                        decidedBy={l.decidedById !== l.userId ? nameOf(l.decidedById) : undefined}
                        fresh={fresh.includes(l.id)}
                        className={cn(initialId === l.id && "ring-2 ring-primary/50")}
                      >
                        {l.status === "PENDING" && !ro && <DecisionBar onDecide={(d, n) => decide(l, d, n)} />}
                      </Petition>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </section>
          )}

          <AwayStrip away={away} today={data.today} people={data.people} holidays={data.holidays} viewerId={me.id} />

          {/* Kendi dilekçelerim */}
          <section aria-labelledby="benim-baslik">
            <h2 id="benim-baslik" className="font-display text-lg font-semibold tracking-tight">
              Dilekçelerin
            </h2>
            {mine.length ? (
              <ul className="mt-2 divide-y divide-border/70">
                {mine.map((l) => (
                  <LeaveRow key={l.id} l={l} onOpen={() => setOpenId(l.id)} />
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Henüz dilekçen yok. Dinlenmek de işin parçası; sağdaki kumbara seni bekliyor.
              </p>
            )}
          </section>

          {/* Ekibin izinleri (patron / müdür) */}
          {decider && (
            <section aria-labelledby="ekip-baslik">
              <h2 id="ekip-baslik" className="font-display text-lg font-semibold tracking-tight">
                Ekibin izinleri
              </h2>
              {others.length ? (
                <ul className="mt-2 divide-y divide-border/70">
                  {others.map((l) => (
                    <LeaveRow key={l.id} l={l} who={nameOf(l.userId)} onOpen={() => setOpenId(l.id)} />
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Ekipten henüz dilekçe gelmedi.</p>
              )}
            </section>
          )}
        </div>

        <aside className={cn("space-y-10 lg:sticky lg:top-24 lg:self-start", !decider && "max-lg:-order-1")}>
          {myPiggy && <MyPiggy p={myPiggy} year={data.year} />}
          {decider && (
            <TeamPiggies
              piggies={piggies.filter((p) => p.userId !== me.id)}
              people={data.people}
              onSave={ro ? async () => false : saveAllowance}
            />
          )}
        </aside>
      </div>

      <RequestSheet
        open={writing}
        onClose={() => setWriting(false)}
        today={data.today}
        name={me.name}
        to={data.approverName ?? (me.role === "OWNER" ? "" : null)}
        piggy={myPiggy}
        holidays={data.holidays}
        onSend={send}
      />

      <Sheet open={!!opened} onClose={() => setOpenId(null)} title="Dilekçe">
        {opened && (
          <div className="px-5 pb-6">
            <Petition
              leave={opened}
              name={nameOf(opened.userId)}
              to={to(opened)}
              decidedBy={opened.decidedById !== opened.userId ? nameOf(opened.decidedById) : undefined}
            >
              {canCancel(opened) && (
                <div className="flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await cancel(opened);
                      setOpenId(null);
                    }}
                  >
                    <Undo2 /> Geri çek
                  </Button>
                </div>
              )}
            </Petition>
          </div>
        )}
      </Sheet>
    </div>
  );
}

/** Kısa satır: tür, günler, durum damgası. Dokununca kâğıt açılır. */
function LeaveRow({ l, who, onOpen }: { l: Leave; who?: string; onOpen: () => void }) {
  const k = kindOf(l.kind);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-muted/50",
          l.status === "CANCELLED" && "opacity-60",
        )}
      >
        {who ? (
          <Avatar name={who} size="sm" />
        ) : (
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-base" aria-hidden>
            {k.emoji}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {who ? `${who} · ` : ""}
            {rangeLabel(l)}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {k.label} · {daysLabel(l.days)}
          </span>
        </span>
        <LeaveStamp status={l.status} className="shrink-0 text-[10px]" />
      </button>
    </li>
  );
}
