"use client";

import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Check, Circle, Grid3x3, Send, Sparkles, SquareDashed, UserPlus, Zap, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useModule } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { Sheet } from "@/components/ui/sheet";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MolaData } from "@/server/repo";
import type { GameKey } from "@/server/types";
import { DUEL_DATIVE, DUEL_LABEL } from "../games";
import { isDuelGame, type BotLevel, type DuelGame } from "../games/engine";
import { useMolaHub } from "../use-mola-hub";
import { BubbleWrap } from "./bubble-wrap";
import { Duel, type DuelMode } from "./duel";
import { Leaderboard, type Row } from "./leaderboard";
import { Reflex } from "./reflex";

const GAMES: { id: GameKey; label: string; hint: string; icon: LucideIcon; emoji: string; tint: string }[] = [
  { id: "balon", label: "Patpat", hint: "Pıt pıt pıt…", icon: Sparkles, emoji: "🫧", tint: "from-chart-3/20" },
  { id: "xox", label: "XOX düellosu", hint: "Arkadaşınla ya da botla", icon: Grid3x3, emoji: "⭕", tint: "from-primary/20" },
  { id: "dortbagla", label: "Dört Bağla", hint: "Dördünü yan yana diz", icon: Circle, emoji: "🔴", tint: "from-chart-1/20" },
  { id: "kutu", label: "Nokta Kutu", hint: "Kutuları kap, bir daha oyna", icon: SquareDashed, emoji: "🟧", tint: "from-chart-4/20" },
  { id: "refleks", label: "Refleks", hint: "Ne kadar hızlısın?", icon: Zap, emoji: "⚡", tint: "from-warning/25" },
];

const BOARD_TITLE: Record<DuelGame, string> = {
  xox: "XOX galibiyetleri",
  dortbagla: "Dört Bağla galibiyetleri",
  kutu: "Nokta Kutu galibiyetleri",
};

/**
 * Buharı tüten küçük çay bardağı — başlığın canlı öğesi.
 * Yalnızca CSS (transform + opacity, bulanıklık yok): tarayıcı her karede JS ile stil yazmaz,
 * boşta işlemciyi yormaz; "azaltılmış hareket" tercihinde durur (globals.css › .mola-steam).
 */
function SteamingTea() {
  return (
    <span aria-hidden className="relative inline-block">
      <span className="text-3xl">🍵</span>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="mola-steam absolute -top-3 h-4 w-1 rounded-full bg-muted-foreground/25"
          style={{ left: `${30 + i * 18}%`, animationDelay: `${i * 0.6}s` }}
        />
      ))}
    </span>
  );
}

export function MolaView({ data }: { data: MolaData }) {
  const hub = useMolaHub();
  const reduce = useReducedMotion();
  const guniOn = useModule("guni");
  const [game, setGame] = useState<GameKey>("balon");
  const [modes, setModes] = useState<Record<DuelGame, DuelMode>>({ xox: "bot", dortbagla: "bot", kutu: "bot" });
  const [levels, setLevels] = useState<Record<DuelGame, BotLevel>>({ xox: "kolay", dortbagla: "kolay", kutu: "kolay" });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteGame, setInviteGame] = useState<DuelGame>("dortbagla");
  const [myBalon, setMyBalon] = useState(0);
  const [myReflex, setMyReflex] = useState<number | null>(null);

  const { viewer } = data;
  const me = { id: viewer.id, name: viewer.name };
  const userOf = (id: string) => data.users.find((u) => u.id === id);
  // Düelloya herkes çağrılabilir (şube fark etmez)
  const people = data.users.filter((u) => u.id !== viewer.id).map(({ id, name }) => ({ id, name }));

  // Yeni bir düello başlayınca o oyuna ve "Arkadaşla" sekmesine geç
  const match = hub.state?.match ?? null;
  const [seenMatch, setSeenMatch] = useState<string | null>(null);
  if ((match?.id ?? null) !== seenMatch) {
    setSeenMatch(match?.id ?? null);
    if (match && !match.over) {
      setGame(match.game);
      setModes((m) => ({ ...m, [match.game]: "friend" }));
    }
  }

  // Odadakiler: sunucuda şu an Mola odasını açık tutanlar + örnek veri
  const liveIds = new Set(hub.state?.online ?? []);
  const inRoom = [
    viewer,
    ...data.users.filter(
      (u) =>
        u.id !== viewer.id &&
        (liveIds.has(u.id) || data.presence.some((p) => p.userId === u.id && p.screen === "mola" && p.status !== "OFFLINE")),
    ),
  ];

  const incoming = (hub.state?.invites ?? []).filter((i) => i.to.id === viewer.id);

  /** Davet listesi için: odada → çevrimiçi → uzakta → çevrimdışı (kim hemen cevap verebilir belli olsun) */
  const roomIds = new Set(inRoom.map((u) => u.id));
  const reachOf = (id: string) => {
    if (roomIds.has(id)) return 0;
    const st = data.presence.find((p) => p.userId === id)?.status;
    return st === "ONLINE" ? 1 : st === "IDLE" ? 2 : 3;
  };
  const REACH = [
    { dot: "bg-success", label: "Odada · çağır" },
    { dot: "bg-success", label: "Çevrimiçi · çağır" },
    { dot: "bg-warning", label: "Uzakta · çağır" },
    { dot: "bg-muted-foreground/40", label: "Çağır" },
  ];

  const rowsFor = (g: GameKey, mine: number | null): Row[] => {
    const rows: Row[] = data.scores
      .filter((s) => s.game === g)
      .map((s) => ({ userId: s.userId, name: userOf(s.userId)?.name ?? "?", value: s.value }));
    // Düello galibiyetleri sunucudan (botla kazanılanlar dahil)
    const live = isDuelGame(g) ? (hub.state?.wins[g] ?? {}) : {};
    for (const [uid, n] of Object.entries(live)) {
      const r = rows.find((x) => x.userId === uid);
      if (r) r.value += n;
      else rows.push({ userId: uid, name: userOf(uid)?.name ?? "?", value: n });
    }
    if (mine !== null && mine > 0) {
      const existing = rows.find((r) => r.userId === viewer.id);
      if (existing) existing.value = g === "refleks" ? Math.min(existing.value, mine) : existing.value + mine;
      else rows.push({ userId: viewer.id, name: viewer.name, value: mine });
    }
    for (const r of rows) if (r.userId === viewer.id) r.you = true;
    return rows;
  };

  const balonTeam = data.scores.filter((s) => s.game === "balon").reduce((n, s) => n + s.value, 0) + myBalon;
  const reflexScores = data.scores.filter((s) => s.game === "refleks").map((s) => s.value);
  const teamBestReflex = reflexScores.length ? Math.min(...reflexScores) : null;

  const openGame = (g: DuelGame, mode: DuelMode) => {
    setGame(g);
    setModes((m) => ({ ...m, [g]: mode }));
  };

  const invite = async (to: { id: string; name: string }) => {
    setInviteOpen(false);
    if (await hub.send({ a: "invite", game: inviteGame, to: to.id, toName: to.name })) openGame(inviteGame, "friend");
  };

  const accept = async (id: string, g: DuelGame) => {
    if (await hub.send({ a: "accept", id })) openGame(g, "friend");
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
                    exit={{ scale: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 22, delay: i * 0.08 }}
                    className="relative"
                  >
                    <Avatar name={u.name} size="sm" className="ring-2 ring-card" />
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
            <span className="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
              <span className="relative flex size-2 shrink-0">
                <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-60" />
                <span className="relative size-2 rounded-full bg-success" />
              </span>
              <span className="hidden sm:inline">Şu an odada</span>
              <span className="sm:hidden">Odada</span> {inRoom.length}
            </span>
          </div>
        </div>
        <button
          onClick={() => {
            setInviteGame(isDuelGame(game) ? game : "dortbagla");
            setInviteOpen(true);
          }}
          className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium whitespace-nowrap text-primary-foreground shadow-[0_8px_20px_-8px_var(--primary)] transition-transform active:scale-[0.97]"
        >
          <UserPlus className="size-4" />
          <span className="hidden sm:inline">Arkadaşına meydan oku</span>
          <span className="sm:hidden">Meydan oku</span>
        </button>
      </div>

      {/* Gelen davetler: hangi oyunda olursan ol önüne düşer */}
      <AnimatePresence initial={false}>
        {incoming.map((inv) => (
          <motion.div
            key={inv.id}
            layout
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            className="shadow-soft mt-4 flex items-center gap-3 overflow-hidden rounded-2xl border border-primary/30 bg-card px-4 py-3"
          >
            <motion.span
              animate={reduce ? undefined : { rotate: [0, -12, 12, -6, 0] }}
              transition={reduce ? undefined : { duration: 0.9, repeat: Infinity, repeatDelay: 2.4 }}
            >
              <Avatar name={inv.from.name} size="md" />
            </motion.span>
            <p className="min-w-0 flex-1 text-sm">
              <span className="font-semibold">{firstName(inv.from.name)}</span> seni{" "}
              <span className="font-semibold">{DUEL_DATIVE[inv.game]}</span> çağırıyor
            </p>
            <button
              onClick={() => void hub.send({ a: "decline", id: inv.id })}
              className="h-9 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Sonra
            </button>
            <button
              onClick={() => void accept(inv.id, inv.game)}
              className="flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground"
            >
              <Check className="size-4" />
              Oyna
            </button>
          </motion.div>
        ))}
      </AnimatePresence>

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
            {game === g.id && <motion.span layoutId="mola-chip" className="absolute inset-0 rounded-full bg-primary/10" />}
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
            const playing = match && !match.over && match.game === g.id;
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
                  <span className="block truncate text-xs text-muted-foreground">{playing ? "Masan seni bekliyor" : g.hint}</span>
                </span>
                {playing && <span className="relative ml-auto size-2 shrink-0 animate-pulse rounded-full bg-success" />}
                {active && <motion.span layoutId="mola-bar" className="absolute top-3 bottom-3 left-0 w-[3px] rounded-full bg-primary" />}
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
              {isDuelGame(game) && (
                <Duel
                  game={game}
                  mode={modes[game]}
                  onMode={(m) => setModes((x) => ({ ...x, [game]: m }))}
                  level={levels[game]}
                  onLevel={(l) => setLevels((x) => ({ ...x, [game]: l }))}
                  hub={hub}
                  viewer={me}
                  people={people}
                  guniOn={guniOn}
                  onGoto={(g) => openGame(g, "friend")}
                />
              )}
              {game === "refleks" && (
                <Reflex
                  best={myReflex}
                  teamBest={teamBestReflex}
                  onResult={(ms) => setMyReflex((b) => (b === null ? ms : Math.min(b, ms)))}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Sıralama */}
        <div className="space-y-4">
          {game === "balon" && <Leaderboard title="Patpat ustaları" rows={rowsFor("balon", myBalon)} unit="🫧" />}
          {isDuelGame(game) && (
            <Leaderboard title={BOARD_TITLE[game]} rows={rowsFor(game, null)} empty="İlk galibiyet senin olsun" />
          )}
          {game === "refleks" && <Leaderboard title="En hızlılar" rows={rowsFor("refleks", myReflex)} unit="ms" lowerIsBetter />}
        </div>
      </div>

      {/* Meydan okuma: oyun + kişi */}
      <Sheet open={inviteOpen} onClose={() => setInviteOpen(false)} title="Kime meydan okuyalım?">
        <div className="px-5 pb-6">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Oyun">
            {(["xox", "dortbagla", "kutu"] as const).map((g) => (
              <button
                key={g}
                role="radio"
                aria-checked={inviteGame === g}
                onClick={() => setInviteGame(g)}
                className={cn(
                  "h-9 rounded-full border px-3.5 text-sm font-medium transition-colors",
                  inviteGame === g ? "border-primary/40 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {DUEL_LABEL[g]}
              </button>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[...people]
              .sort((a, b) => reachOf(a.id) - reachOf(b.id))
              .map((u) => {
                const reach = REACH[reachOf(u.id)];
                return (
                  <button
                    key={u.id}
                    onClick={() => void invite(u)}
                    className="group flex flex-col items-center gap-2 rounded-2xl border border-border p-4 transition-colors hover:border-primary/40 hover:bg-primary/5"
                  >
                    <span className="relative">
                      <Avatar name={u.name} size="lg" />
                      <span
                        className={cn(
                          "absolute right-0 bottom-0 size-3 rounded-full ring-2 ring-card",
                          reach.dot,
                        )}
                      />
                    </span>
                    <span className="text-sm font-medium">{firstName(u.name)}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground transition-colors group-hover:text-primary">
                      <Send className="size-3" />
                      {reach.label}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      </Sheet>
    </div>
  );
}
