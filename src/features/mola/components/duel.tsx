"use client";

import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Bot, Flag, LogOut, RotateCcw, Send, Users, X } from "lucide-react";
import { Confetti } from "@/components/motion/confetti";
import { Avatar } from "@/components/ui/avatar";
import { Mascot, type Mood } from "@/features/tour/mascot";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DUEL_LABEL, ENGINES } from "../games";
import { other, type BotLevel, type DuelGame, type Outcome, type Seat } from "../games/engine";
import type { DuelPerson } from "../protocol";
import { useBotMatch, type MolaHubApi } from "../use-mola-hub";
import { Connect4Board, DotsBoard, XoxBoard, type BoardProps } from "./boards";

export type DuelMode = "bot" | "friend";

const RULES: Record<DuelGame, string> = {
  xox: "Üçünü yan yana, alt alta ya da çapraz diz.",
  dortbagla: "Sütuna taş bırak; dördünü yan yana, alt alta ya da çapraz bağlayan kazanır.",
  kutu: "Sırayla çizgi çek. Kutunun dördüncü kenarını çizen kutuyu alır ve bir daha oynar.",
};

/** Seçilen oyunun tahtası */
function Board(props: BoardProps<unknown> & { game: DuelGame }) {
  const { game, ...rest } = props;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = rest as BoardProps<any>;
  if (game === "xox") return <XoxBoard {...p} />;
  if (game === "dortbagla") return <Connect4Board {...p} />;
  return <DotsBoard {...p} />;
}

const initialOf = (name: string) => name.trim().charAt(0).toLocaleUpperCase("tr");

export function Duel({
  game,
  mode,
  onMode,
  level,
  onLevel,
  hub,
  viewer,
  people,
  guniOn,
  onGoto,
}: {
  game: DuelGame;
  mode: DuelMode;
  onMode: (m: DuelMode) => void;
  level: BotLevel;
  onLevel: (l: BotLevel) => void;
  hub: MolaHubApi;
  viewer: DuelPerson;
  people: DuelPerson[];
  guniOn: boolean;
  onGoto: (g: DuelGame) => void;
}) {
  const match = hub.state?.match ?? null;
  const here = match?.game === game;
  // Süren bir arkadaş oyunu varsa o görünür
  const showFriend = mode === "friend" || (here && !!match && !match.over);
  const onlineOthers = (hub.state?.online ?? []).filter((id) => id !== viewer.id).length;

  return (
    <div className="flex flex-col items-center">
      {/* Kiminle? */}
      <div className="flex w-full max-w-md items-center justify-between gap-2">
        <div role="tablist" aria-label="Rakip" className="relative flex rounded-full border border-border bg-muted/50 p-1">
          {(["bot", "friend"] as const).map((m) => {
            const on = (m === "friend") === showFriend;
            return (
              <button
                key={m}
                role="tab"
                aria-selected={on}
                onClick={() => onMode(m)}
                className={cn(
                  "relative flex h-8 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors",
                  on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {on && <motion.span layoutId={`duel-mode-${game}`} className="shadow-soft absolute inset-0 rounded-full bg-card" />}
                <span className="relative flex items-center gap-1.5">
                  {m === "bot" ? <Bot className="size-3.5" /> : <Users className="size-3.5" />}
                  {m === "bot" ? "Botla" : "Arkadaşla"}
                  {m === "friend" && onlineOthers > 0 && (
                    <span className="grid h-4 min-w-4 place-items-center rounded-full bg-success px-1 text-[10px] font-semibold text-white tabular-nums">
                      {onlineOthers}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        {!showFriend && (
          <div className="flex rounded-full border border-border p-0.5 text-xs" role="radiogroup" aria-label="Zorluk">
            {(["kolay", "zor"] as const).map((l) => (
              <button
                key={l}
                role="radio"
                aria-checked={level === l}
                onClick={() => onLevel(l)}
                className={cn(
                  "h-7 rounded-full px-3 font-medium capitalize transition-colors",
                  level === l ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {l === "kolay" ? "Kolay" : "Zor"}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="mt-3 w-full max-w-md text-xs text-muted-foreground">{RULES[game]}</p>

      {showFriend ? (
        <FriendSide game={game} hub={hub} viewer={viewer} people={people} onGoto={onGoto} onBot={() => onMode("bot")} />
      ) : (
        <BotSide key={`${game}-${level}`} game={game} level={level} hub={hub} viewer={viewer} guniOn={guniOn} />
      )}
    </div>
  );
}

/* ───────── Botla ───────── */

function BotSide({
  game,
  level,
  hub,
  viewer,
  guniOn,
}: {
  game: DuelGame;
  level: BotLevel;
  hub: MolaHubApi;
  viewer: DuelPerson;
  guniOn: boolean;
}) {
  const m = useBotMatch(game, level, () => {
    if (hub.live) void hub.send({ a: "botWin", game });
  });
  const botName = guniOn ? "Güni" : "Bot";
  const mood: Mood = m.thinking ? "think" : m.outcome ? (m.outcome.winner === 0 ? "cheer" : m.outcome.winner === 1 ? "wink" : "relax") : "happy";
  const botFace = guniOn ? (
    <Mascot mood={mood} size={34} still />
  ) : (
    <span className="grid size-8 place-items-center rounded-full bg-muted text-muted-foreground">
      <Bot className="size-4" />
    </span>
  );

  const status = m.outcome
    ? m.outcome.winner === 0
      ? "Kazandın! 🎉"
      : m.outcome.winner === 1
        ? `${botName} kazandı`
        : "Berabere"
    : m.thinking
      ? null
      : "Sıra sende";

  return (
    <>
      <Scoreboard
        left={{ face: <Avatar name={viewer.name} size="sm" />, label: `Sen${markOf(game, 0)}`, value: m.tally.you }}
        right={{ face: botFace, label: `${botName}${markOf(game, 1)}`, value: m.tally.them }}
        draws={m.tally.draw}
        live={game === "kutu" ? (m.state as { score: [number, number] }).score : undefined}
      />
      <Arena game={game} burst={m.outcome?.winner === 0 ? m.seq : 0}>
        <Board
          game={game}
          state={m.state}
          me={0}
          canMove={!m.thinking && !m.outcome}
          outcome={m.outcome}
          onMove={(mv) => void m.play(mv)}
          initials={[initialOf(viewer.name), guniOn ? "G" : "B"]}
        />
      </Arena>
      <StatusLine thinking={m.thinking ? botName : null} text={status} win={m.outcome?.winner === 0}>
        {m.outcome && (
          <Pill onClick={m.rematch} primary>
            <RotateCcw className="size-3.5" />
            Rövanş
          </Pill>
        )}
      </StatusLine>
    </>
  );
}

const markOf = (game: DuelGame, seat: Seat) => (game === "xox" ? (seat === 0 ? " · X" : " · O") : "");

/* ───────── Arkadaşla ───────── */

function FriendSide({
  game,
  hub,
  viewer,
  people,
  onGoto,
  onBot,
}: {
  game: DuelGame;
  hub: MolaHubApi;
  viewer: DuelPerson;
  people: DuelPerson[];
  onGoto: (g: DuelGame) => void;
  onBot: () => void;
}) {
  const reduce = useReducedMotion();
  const st = hub.state;
  const match = st?.match ?? null;

  if (!hub.live && !st)
    return (
      <Quiet>
        Oda sunucusuna bağlanılamadı. Şimdilik{" "}
        <button onClick={onBot} className="font-medium text-primary hover:underline">
          botla oyna
        </button>
        .
      </Quiet>
    );

  // Başka oyunda masadasın
  if (match && match.game !== game) {
    const opp = match.seats.find((p) => p.id !== viewer.id)!;
    return (
      <Quiet>
        Şu an {firstName(opp.name)} ile {DUEL_LABEL[match.game]} masasındasın.{" "}
        <button onClick={() => onGoto(match.game)} className="font-medium text-primary hover:underline">
          Oyuna dön
        </button>
      </Quiet>
    );
  }

  if (match) {
    const eng = ENGINES[game];
    const me: Seat = match.seats[0].id === viewer.id ? 0 : 1;
    const opp = match.seats[other(me)];
    const outcome: Outcome | null = match.over ? { winner: match.winner, line: match.line } : null;
    const myTurn = !match.over && eng.turn(match.state) === me;
    const oppGone = match.endedBy === "left";
    const status = match.over
      ? match.endedBy === "resign"
        ? match.winner === me
          ? `${firstName(opp.name)} pes etti 🏳️`
          : "Pes ettin"
        : oppGone && match.winner === me
          ? `${firstName(opp.name)} ayrıldı, galibiyet senin`
          : match.winner === me
            ? "Kazandın! 🎉"
            : match.winner === null
              ? "Berabere"
              : `${firstName(opp.name)} kazandı`
      : myTurn
        ? "Sıra sende"
        : null;

    return (
      <>
        <Scoreboard
          left={{ face: <Avatar name={viewer.name} size="sm" />, label: `Sen${markOf(game, me)}`, value: match.score[me] }}
          right={{ face: <Avatar name={opp.name} size="sm" />, label: `${firstName(opp.name)}${markOf(game, other(me))}`, value: match.score[other(me)] }}
          draws={match.draws}
          live={game === "kutu" ? ((s) => [s[me], s[other(me)]] as [number, number])((match.state as { score: [number, number] }).score) : undefined}
        />
        <Arena game={game} burst={match.over && match.winner === me ? match.seq : 0}>
          <Board
            game={game}
            state={match.state}
            me={me}
            canMove={myTurn}
            outcome={outcome}
            onMove={(mv) => void hub.send({ a: "move", matchId: match.id, move: mv })}
            initials={[initialOf(match.seats[0].name), initialOf(match.seats[1].name)]}
          />
        </Arena>
        <StatusLine thinking={!match.over && !myTurn ? firstName(opp.name) : null} text={status} win={match.over && match.winner === me}>
          {!match.over && (
            <Pill onClick={() => void hub.send({ a: "resign", matchId: match.id })}>
              <Flag className="size-3.5" />
              Pes et
            </Pill>
          )}
          {match.over && !oppGone && (
            <Pill onClick={() => void hub.send({ a: "rematch", matchId: match.id })} primary={!match.rematch[me]} disabled={match.rematch[me]}>
              <RotateCcw className="size-3.5" />
              {match.rematch[me] ? "Bekleniyor…" : match.rematch[other(me)] ? "Rövanşı kabul et" : "Rövanş"}
            </Pill>
          )}
          {match.over && (
            <Pill onClick={() => void hub.send({ a: "leave", matchId: match.id })}>
              <LogOut className="size-3.5" />
              Masadan kalk
            </Pill>
          )}
        </StatusLine>
      </>
    );
  }

  // Masada değilsin: kime meydan okuyalım?
  const online = new Set(st?.online ?? []);
  const outgoing = (st?.invites ?? []).filter((i) => i.from.id === viewer.id && i.game === game);
  const sorted = [...people].sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)) || a.name.localeCompare(b.name, "tr"));
  const anyoneHere = sorted.some((p) => online.has(p.id));

  return (
    <div className="mt-5 w-full max-w-md">
      <AnimatePresence initial={false}>
        {outgoing.map((inv) => (
          <motion.div
            key={inv.id}
            layout
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-3 flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-3.5 py-2.5"
          >
            <span className="relative">
              <Avatar name={inv.to.name} size="sm" />
              <motion.span
                className="absolute -inset-1 rounded-full border-2 border-primary/50"
                animate={reduce ? { opacity: 0.6 } : { scale: [1, 1.25], opacity: [0.8, 0] }}
                transition={reduce ? undefined : { duration: 1.4, repeat: Infinity }}
              />
            </span>
            <p className="min-w-0 flex-1 text-sm">
              <span className="font-medium">{firstName(inv.to.name)}</span>
              <span className="text-muted-foreground"> cevap verecek…</span>
            </p>
            <button
              onClick={() => void hub.send({ a: "cancel", id: inv.id })}
              aria-label="Daveti geri al"
              className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>

      <p className="mb-2 text-sm font-medium">Kime meydan okuyalım?</p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {sorted.map((p, i) => {
          const here = online.has(p.id);
          const sent = outgoing.some((o) => o.to.id === p.id);
          return (
            <motion.li key={p.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
              <button
                onClick={() => void hub.send({ a: "invite", game, to: p.id, toName: p.name })}
                disabled={sent}
                className={cn(
                  "group flex w-full flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 transition-colors",
                  sent ? "border-primary/40 bg-primary/5" : "border-border hover:border-primary/40 hover:bg-primary/5",
                )}
              >
                <span className="relative">
                  <Avatar name={p.name} size="md" />
                  <span
                    className={cn(
                      "absolute right-0 bottom-0 size-3 rounded-full ring-2 ring-card",
                      here ? "bg-success" : "bg-muted-foreground/35",
                    )}
                  />
                </span>
                <span className="max-w-full truncate text-xs font-medium">{firstName(p.name)}</span>
                <span className={cn("flex items-center gap-1 text-[11px]", here ? "text-success" : "text-muted-foreground")}>
                  {sent ? (
                    "Davet gitti"
                  ) : here ? (
                    <>
                      <Send className="size-3" />
                      Odada
                    </>
                  ) : (
                    "Odada değil"
                  )}
                </span>
              </button>
            </motion.li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        {anyoneHere
          ? "Yeşil olanlar şu an Mola odasında, davetin hemen önlerine düşer."
          : "Şu an odada kimse yok. Davetin, Mola odasını açtıklarında önlerine çıkar."}{" "}
        <button onClick={onBot} className="font-medium text-primary hover:underline">
          Beklerken botla oyna
        </button>
      </p>
    </div>
  );
}

/* ───────── Parçalar ───────── */

function Scoreboard({
  left,
  right,
  draws,
  live,
}: {
  left: { face: React.ReactNode; label: string; value: number };
  right: { face: React.ReactNode; label: string; value: number };
  draws: number;
  /** Nokta Kutu: bu oyundaki kutu sayıları [sen, rakip] */
  live?: [number, number];
}) {
  return (
    <div className="mt-4 flex w-full max-w-md items-center justify-between rounded-2xl border border-border bg-muted/40 px-4 py-2.5">
      <div className="flex items-center gap-2">
        {left.face}
        <div className="leading-tight">
          <p className="text-xs text-muted-foreground">{left.label}</p>
          <p className="font-display text-lg font-semibold tabular-nums">{left.value}</p>
        </div>
      </div>
      <div className="text-center leading-tight">
        {live ? (
          <>
            <p className="text-[11px] text-muted-foreground">kutular</p>
            <p className="font-display text-sm font-semibold tabular-nums">
              <span className="text-primary">{live[0]}</span>
              <span className="text-muted-foreground"> – </span>
              <span className="text-chart-3">{live[1]}</span>
            </p>
          </>
        ) : (
          <>
            <p className="text-[11px] text-muted-foreground">berabere</p>
            <p className="text-sm tabular-nums">{draws}</p>
          </>
        )}
      </div>
      <div className="flex items-center gap-2 text-right">
        <div className="leading-tight">
          <p className="text-xs text-muted-foreground">{right.label}</p>
          <p className="font-display text-lg font-semibold tabular-nums">{right.value}</p>
        </div>
        {right.face}
      </div>
    </div>
  );
}

function Arena({ game, burst, children }: { game: DuelGame; burst: number; children: React.ReactNode }) {
  return (
    <div className={cn("relative mt-4 flex w-full justify-center", game === "xox" && "max-w-[20rem]")}>
      {children}
      {burst > 0 && <Confetti key={burst} seed={burst + 7} />}
    </div>
  );
}

function StatusLine({
  thinking,
  text,
  win,
  children,
}: {
  thinking: string | null;
  text: string | null;
  win?: boolean;
  children?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="mt-4 flex min-h-10 flex-wrap items-center justify-center gap-3">
      <AnimatePresence mode="wait">
        {thinking ? (
          <motion.p
            key="t"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            {thinking} düşünüyor
            <span className="flex gap-1">
              {[0, 1, 2].map((d) => (
                <motion.span
                  key={d}
                  className="size-1.5 rounded-full bg-muted-foreground"
                  animate={reduce ? undefined : { y: [0, -4, 0] }}
                  transition={reduce ? undefined : { duration: 0.6, repeat: Infinity, delay: d * 0.12 }}
                />
              ))}
            </span>
          </motion.p>
        ) : (
          text && (
            <motion.p
              key={text}
              initial={{ opacity: 0, y: 4, scale: win ? 0.9 : 1 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              className={cn("text-sm font-medium", win && "text-primary")}
            >
              {text}
            </motion.p>
          )
        )}
      </AnimatePresence>
      {children}
    </div>
  );
}

function Pill({
  onClick,
  primary,
  disabled,
  children,
}: {
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-opacity disabled:opacity-60",
        primary ? "bg-primary text-primary-foreground" : "border border-border bg-card text-foreground hover:bg-muted",
      )}
    >
      {children}
    </motion.button>
  );
}

function Quiet({ children }: { children: React.ReactNode }) {
  return <p className="mt-8 max-w-sm text-center text-sm text-muted-foreground">{children}</p>;
}
