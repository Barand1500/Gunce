"use client";

import { AnimatePresence, motion } from "motion/react";
import { Grid3x3, Send, Sparkles, UserPlus, Utensils, Zap, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Sheet } from "@/components/ui/sheet";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MolaData } from "@/server/repo";
import type { GameKey } from "@/server/types";
import { useWorkspace } from "@/stores/workspace";
import { BubbleWrap } from "./bubble-wrap";
import { Leaderboard, type Row } from "./leaderboard";
import { Reflex } from "./reflex";
import { TierList } from "./tier-list";
import { Xox } from "./xox";

const GAMES: { id: GameKey; label: string; hint: string; icon: LucideIcon; emoji: string; tint: string }[] = [
  { id: "balon", label: "Balon patlatma", hint: "Pıt pıt pıt…", icon: Sparkles, emoji: "🫧", tint: "from-chart-3/20" },
  {
    id: "xox",
    label: "XOX düellosu",
    hint: "Bir arkadaşına meydan oku",
    icon: Grid3x3,
    emoji: "⭕",
    tint: "from-primary/20",
  },
  { id: "refleks", label: "Refleks", hint: "Ne kadar hızlısın?", icon: Zap, emoji: "⚡", tint: "from-warning/25" },
  {
    id: "siralama",
    label: "Öğle yemeği",
    hint: "Tier listesi yap",
    icon: Utensils,
    emoji: "🍽️",
    tint: "from-chart-4/20",
  },
];

/** Türkçe yönelme eki: Elif'e, Emre'ye, Can'a, Burak'a */
function dative(name: string) {
  const vowels = name.toLocaleLowerCase("tr").match(/[aeıioöuü]/g);
  const last = vowels?.[vowels.length - 1] ?? "e";
  const suffix = "aıou".includes(last) ? "a" : "e";
  const endsWithVowel = /[aeıioöuü]$/i.test(name);
  return `${name}'${endsWithVowel ? "y" : ""}${suffix}`;
}

/** Buharı tüten küçük çay bardağı — başlığın canlı öğesi. */
function SteamingTea() {
  return (
    <span aria-hidden className="relative inline-block">
      <span className="text-3xl">🍵</span>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="absolute -top-3 h-4 w-1 rounded-full bg-muted-foreground/30 blur-[1px]"
          style={{ left: `${30 + i * 18}%` }}
          animate={{ y: [6, -10], opacity: [0, 0.8, 0], scaleX: [1, 1.6, 1] }}
          transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.6, ease: "easeOut" }}
        />
      ))}
    </span>
  );
}

export function MolaView({ data }: { data: MolaData }) {
  const toast = useWorkspace((s) => s.toast);
  const [game, setGame] = useState<GameKey>("balon");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [myBalon, setMyBalon] = useState(0);
  const [myXox, setMyXox] = useState(0);
  const [myReflex, setMyReflex] = useState<number | null>(null);

  const { viewer } = data;
  const userOf = (id: string) => data.users.find((u) => u.id === id);
  const teammates = data.users.filter((u) => u.id !== viewer.id && u.branchId === "nev");
  const inRoom = [
    viewer,
    ...data.presence
      .filter((p) => p.screen === "mola" && p.status !== "OFFLINE" && p.userId !== viewer.id)
      .map((p) => userOf(p.userId))
      .filter((u): u is NonNullable<typeof u> => !!u),
  ];

  const rowsFor = (g: GameKey, mine: number | null): Row[] => {
    const rows: Row[] = data.scores
      .filter((s) => s.game === g)
      .map((s) => ({ userId: s.userId, name: userOf(s.userId)?.name ?? "?", value: s.value }));
    if (mine !== null && mine > 0) {
      const existing = rows.find((r) => r.userId === viewer.id);
      if (existing) {
        existing.value = g === "refleks" ? Math.min(existing.value, mine) : existing.value + mine;
        existing.you = true;
      } else rows.push({ userId: viewer.id, name: viewer.name, value: mine, you: true });
    }
    return rows;
  };

  const balonTeam = data.scores.filter((s) => s.game === "balon").reduce((n, s) => n + s.value, 0) + myBalon;
  const reflexScores = data.scores.filter((s) => s.game === "refleks").map((s) => s.value);
  const teamBestReflex = reflexScores.length ? Math.min(...reflexScores) : null;

  const invite = (name: string) => {
    setInviteOpen(false);
    toast(`${dative(firstName(name))} davet gönderildi`, "info");
  };

  const current = GAMES.find((g) => g.id === game)!;

  return (
    <div>
      {/* Araç satırı: odadakiler · davet */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <SteamingTea />
          <div className="shadow-soft flex items-center gap-2.5 rounded-full border border-border bg-card py-1 pr-3 pl-1">
            <div className="flex -space-x-2">
              <AnimatePresence>
                {inRoom.map((u, i) => (
                  <motion.span
                    key={u.id}
                    initial={{ scale: 0, y: 6 }}
                    animate={{ scale: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 22, delay: i * 0.08 }}
                    className="relative"
                  >
                    <Avatar name={u.name} size="sm" className="ring-2 ring-card" />
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="relative flex size-2">
                <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60" />
                <span className="relative size-2 rounded-full bg-success" />
              </span>
              Şu an odada {inRoom.length}
            </span>
          </div>
        </div>
        <button
          onClick={() => setInviteOpen(true)}
          className="flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-[0_8px_20px_-8px_var(--primary)] transition-transform active:scale-[0.97]"
        >
          <UserPlus className="size-4" />
          <span className="hidden sm:inline">Arkadaşını davet et</span>
          <span className="sm:hidden">Davet et</span>
        </button>
      </div>

      {/* Mobil oyun seçici */}
      <div className="-mx-4 mt-5 flex scrollbar-none gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
        {GAMES.map((g) => (
          <button
            key={g.id}
            onClick={() => setGame(g.id)}
            aria-pressed={game === g.id}
            className={cn(
              "relative flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
              game === g.id ? "border-primary/40 text-foreground" : "border-border bg-card text-muted-foreground",
            )}
          >
            {game === g.id && (
              <motion.span layoutId="mola-chip" className="absolute inset-0 rounded-full bg-primary/10" />
            )}
            <span className="relative">{g.emoji}</span>
            <span className="relative">{g.label}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:mt-6 lg:grid-cols-[15rem_minmax(0,1fr)_18rem] xl:grid-cols-[16rem_minmax(0,1fr)_20rem]">
        {/* Masaüstü oyun kartları */}
        <div className="hidden flex-col gap-2.5 lg:flex">
          {GAMES.map((g, i) => {
            const active = game === g.id;
            return (
              <motion.button
                key={g.id}
                onClick={() => setGame(g.id)}
                aria-pressed={active}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06 }}
                whileHover={{ y: -2 }}
                className={cn(
                  "group shadow-soft relative flex items-center gap-3 overflow-hidden rounded-2xl border bg-card p-3.5 text-left transition-colors",
                  active ? "border-primary/40" : "border-border hover:border-muted-foreground/30",
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent opacity-0 transition-opacity",
                    g.tint,
                    active && "opacity-100",
                  )}
                />
                <motion.span
                  className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-2xl"
                  animate={active ? { rotate: [0, -10, 10, 0] } : { rotate: 0 }}
                  transition={{ duration: 0.5 }}
                >
                  {g.emoji}
                </motion.span>
                <span className="relative min-w-0">
                  <span className="block text-sm font-semibold">{g.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{g.hint}</span>
                </span>
                {active && (
                  <motion.span
                    layoutId="mola-bar"
                    className="absolute top-3 bottom-3 left-0 w-[3px] rounded-full bg-primary"
                  />
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Oyun alanı */}
        <div className="grain shadow-soft relative overflow-hidden rounded-[1.75rem] border border-border bg-card p-4 sm:p-6 lg:min-h-[30rem]">
          <div className="mb-5 flex items-center gap-2">
            <current.icon className="size-4 text-primary" />
            <h2 className="font-display text-lg font-semibold tracking-tight">{current.label}</h2>
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={game}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
            >
              {game === "balon" && <BubbleWrap onPop={() => setMyBalon((n) => n + 1)} teamTotal={balonTeam} />}
              {game === "xox" && (
                <Xox
                  opponents={teammates.map(({ id, name }) => ({ id, name }))}
                  viewerName={viewer.name}
                  onWin={() => setMyXox((n) => n + 1)}
                />
              )}
              {game === "refleks" && (
                <Reflex
                  best={myReflex}
                  teamBest={teamBestReflex}
                  onResult={(ms) => setMyReflex((b) => (b === null ? ms : Math.min(b, ms)))}
                />
              )}
              {game === "siralama" && <TierList />}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Sıralama */}
        <div className="space-y-4">
          {game === "balon" && <Leaderboard title="Balon ustaları" rows={rowsFor("balon", myBalon)} unit="🫧" />}
          {game === "xox" && <Leaderboard title="XOX galibiyetleri" rows={rowsFor("xox", myXox)} />}
          {game === "refleks" && (
            <Leaderboard title="En hızlılar" rows={rowsFor("refleks", myReflex)} unit="ms" lowerIsBetter />
          )}
          {game === "siralama" && (
            <div className="shadow-soft rounded-2xl border border-border bg-card p-4">
              <h3 className="font-display text-[0.95rem] font-semibold tracking-tight">Ekibin favorisi</h3>
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-muted/50 p-3">
                <span className="text-3xl">🏺</span>
                <div>
                  <p className="text-sm font-semibold">Testi kebabı</p>
                  <p className="text-xs text-muted-foreground">5 kişi S sırasına koydu</p>
                </div>
              </div>
            </div>
          )}
          <div className="rounded-2xl border border-dashed border-border p-4 text-xs leading-relaxed text-muted-foreground">
            Mola da işin parçası. 10 dakika ara, 1 saat odak. ☕
          </div>
        </div>
      </div>

      {/* Davet */}
      <Sheet open={inviteOpen} onClose={() => setInviteOpen(false)} title="Kimi çağıralım?">
        <div className="grid grid-cols-2 gap-2 px-5 pb-6 sm:grid-cols-3">
          {teammates.map((u) => {
            const p = data.presence.find((x) => x.userId === u.id);
            const online = p && p.status !== "OFFLINE";
            return (
              <button
                key={u.id}
                onClick={() => invite(u.name)}
                className="group flex flex-col items-center gap-2 rounded-2xl border border-border p-4 transition-colors hover:border-primary/40 hover:bg-primary/5"
              >
                <span className="relative">
                  <Avatar name={u.name} size="lg" />
                  <span
                    className={cn(
                      "absolute right-0 bottom-0 size-3 rounded-full ring-2 ring-card",
                      online ? "bg-success" : "bg-muted-foreground/40",
                    )}
                  />
                </span>
                <span className="text-sm font-medium">{firstName(u.name)}</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground transition-colors group-hover:text-primary">
                  <Send className="size-3" />
                  Davet et
                </span>
              </button>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}
