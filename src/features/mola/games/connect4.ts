import { other, pickRandom, type BotLevel, type Engine, type Outcome, type Seat } from "./engine";

/** Dört Bağla: 7 sütun × 6 satır. Hücre dizini = satır × 7 + sütun (satır 0 en üstte). */
export const COLS = 7;
export const ROWS = 6;

export type C4State = { grid: (Seat | null)[]; turn: Seat; last?: number };

const at = (r: number, c: number) => r * COLS + c;

/** Sütunda taşın düşeceği satır (doluysa -1) */
export function dropRow(grid: (Seat | null)[], c: number) {
  for (let r = ROWS - 1; r >= 0; r--) if (grid[at(r, c)] === null) return r;
  return -1;
}

/** Olası tüm dörtlü pencereler (yatay, dikey, iki çapraz) */
const WINDOWS: number[][] = (() => {
  const w: number[][] = [];
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      for (const [dr, dc] of dirs) {
        const cells: number[] = [];
        for (let k = 0; k < 4; k++) {
          const rr = r + dr * k;
          const cc = c + dc * k;
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) break;
          cells.push(at(rr, cc));
        }
        if (cells.length === 4) w.push(cells);
      }
  return w;
})();

function outcome(s: C4State): Outcome | null {
  for (const w of WINDOWS) {
    const v = s.grid[w[0]];
    if (v !== null && w.every((i) => s.grid[i] === v)) return { winner: v, line: w };
  }
  return s.grid.every((v) => v !== null) ? { winner: null } : null;
}

function apply(s: C4State, seat: Seat, c: number): C4State | null {
  if (s.turn !== seat || outcome(s)) return null;
  const r = dropRow(s.grid, c);
  if (r < 0) return null;
  const grid = s.grid.slice();
  grid[at(r, c)] = seat;
  return { grid, turn: other(seat), last: at(r, c) };
}

/* ───────── Bot: alfa-beta budamalı negamax ───────── */

/** Konumun puanı `me` açısından: dörtlü pencerelerdeki fırsatlar ve tehditler, merkez sütun */
function evaluate(grid: (Seat | null)[], me: Seat) {
  const them = other(me);
  let score = 0;
  for (let r = 0; r < ROWS; r++) if (grid[at(r, 3)] === me) score += 3;
  for (const w of WINDOWS) {
    let mine = 0;
    let theirs = 0;
    for (const i of w) {
      if (grid[i] === me) mine++;
      else if (grid[i] === them) theirs++;
    }
    if (mine && theirs) continue;
    if (mine === 3) score += 5;
    else if (mine === 2) score += 2;
    if (theirs === 3) score -= 6;
    else if (theirs === 2) score -= 2;
  }
  return score;
}

/** Merkezden kenara: budama daha erken keser */
const ORDER = [3, 2, 4, 1, 5, 0, 6];

function negamax(s: C4State, depth: number, alpha: number, beta: number, me: Seat): number {
  const o = outcome(s);
  // `me` her çağrıda sırası gelen taraftır
  if (o) return o.winner === null ? 0 : o.winner === me ? 100_000 + depth : -100_000 - depth;
  if (depth === 0) return evaluate(s.grid, me);
  let best = -Infinity;
  for (const c of ORDER) {
    const next = apply(s, me, c);
    if (!next) continue;
    const v = -negamax(next, depth - 1, -beta, -alpha, other(me));
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

function bot(s: C4State, seat: Seat, level: BotLevel): number {
  const legal = ORDER.filter((c) => dropRow(s.grid, c) >= 0);
  // Kolay: ara sıra dalgın, ama bariz kazancı ve bariz tehdidi görür
  if (level === "kolay" && Math.random() < 0.3) {
    for (const who of [seat, other(seat)])
      for (const c of legal) {
        const t = apply({ ...s, turn: who }, who, c);
        if (t && outcome(t)?.winner === who) return c;
      }
    return pickRandom(legal);
  }
  const depth = level === "zor" ? 6 : 2;
  let best = -Infinity;
  let picks: number[] = [];
  for (const c of legal) {
    const v = -negamax(apply(s, seat, c)!, depth - 1, -Infinity, Infinity, other(seat));
    if (v > best) {
      best = v;
      picks = [c];
    } else if (v === best) picks.push(c);
  }
  return pickRandom(picks);
}

export const connect4Engine: Engine<C4State, number> = {
  id: "dortbagla",
  init: (starter) => ({ grid: Array(COLS * ROWS).fill(null), turn: starter }),
  turn: (s) => s.turn,
  parse: (m) => (Number.isInteger(m) && (m as number) >= 0 && (m as number) < COLS ? (m as number) : null),
  apply,
  outcome,
  bot,
};
