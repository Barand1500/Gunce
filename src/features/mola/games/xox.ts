import { other, pickRandom, type BotLevel, type Engine, type Outcome, type Seat } from "./engine";

export type XoxState = { cells: (Seat | null)[]; turn: Seat; last?: number };

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function outcome(s: XoxState): Outcome | null {
  for (const l of LINES) {
    const v = s.cells[l[0]];
    if (v !== null && v === s.cells[l[1]] && v === s.cells[l[2]]) return { winner: v, line: l };
  }
  return s.cells.every((c) => c !== null) ? { winner: null } : null;
}

function apply(s: XoxState, seat: Seat, m: number): XoxState | null {
  if (s.turn !== seat || s.cells[m] !== null || outcome(s)) return null;
  const cells = s.cells.slice();
  cells[m] = seat;
  return { cells, turn: other(seat), last: m };
}

/** Kusursuz oyun (minimax): zor seviye yenilmez */
function minimax(s: XoxState, me: Seat): number {
  const o = outcome(s);
  if (o) return o.winner === null ? 0 : o.winner === me ? 10 : -10;
  const moves = s.cells.flatMap((c, i) => (c === null ? [i] : []));
  const scores = moves.map((i) => minimax(apply(s, s.turn, i)!, me));
  return s.turn === me ? Math.max(...scores) : Math.min(...scores);
}

function bot(s: XoxState, seat: Seat, level: BotLevel): number {
  const empty = s.cells.flatMap((c, i) => (c === null ? [i] : []));
  if (level === "zor") {
    // Boş tahtada hesap gereksiz: merkez ya da köşe eşit derecede iyi
    if (empty.length === 9) return pickRandom([0, 2, 4, 6, 8]);
    let best = -Infinity;
    let picks: number[] = [];
    for (const i of empty) {
      const v = minimax(apply(s, seat, i)!, seat);
      if (v > best) {
        best = v;
        picks = [i];
      } else if (v === best) picks.push(i);
    }
    return pickRandom(picks);
  }
  // Kolay: kazan → engelle (çoğu zaman) → merkez → köşe → rastgele
  for (const who of [seat, other(seat)]) {
    for (const i of empty) {
      const t = s.cells.slice();
      t[i] = who;
      if (outcome({ ...s, cells: t })?.winner === who && (who === seat || Math.random() < 0.75)) return i;
    }
  }
  if (s.cells[4] === null && Math.random() < 0.6) return 4;
  const corners = [0, 2, 6, 8].filter((i) => s.cells[i] === null);
  if (corners.length && Math.random() < 0.6) return pickRandom(corners);
  return pickRandom(empty);
}

export const xoxEngine: Engine<XoxState, number> = {
  id: "xox",
  init: (starter) => ({ cells: Array(9).fill(null), turn: starter }),
  turn: (s) => s.turn,
  parse: (m) => (Number.isInteger(m) && (m as number) >= 0 && (m as number) < 9 ? (m as number) : null),
  apply,
  outcome,
  bot,
};
