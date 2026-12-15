import { other, pickRandom, type BotLevel, type Engine, type Outcome, type Seat } from "./engine";

/**
 * Nokta Kutu: 4×4 kutu (5×5 nokta). Sırayla iki nokta arasına çizgi çekilir; bir kutunun dördüncü
 * kenarını kapatan kutuyu alır ve bir daha oynar. Kutular bitince çok kutusu olan kazanır.
 *
 * Kenar dizini: yataylar 0–19 (satır r: 0–4, sütun c: 0–3 → r×4+c),
 * dikeyler 20–39 (satır r: 0–3, sütun c: 0–4 → 20 + r×5+c). Kutu dizini r×4+c.
 */
export const N = 4;
export const H_COUNT = (N + 1) * N;
export const EDGE_COUNT = H_COUNT * 2;

export type DotsState = {
  edges: (Seat | null)[];
  boxes: (Seat | null)[];
  turn: Seat;
  score: [number, number];
  last?: number;
};

export const hEdge = (r: number, c: number) => r * N + c;
export const vEdge = (r: number, c: number) => H_COUNT + r * (N + 1) + c;
export const boxEdges = (b: number) => {
  const r = Math.floor(b / N);
  const c = b % N;
  return [hEdge(r, c), hEdge(r + 1, c), vEdge(r, c), vEdge(r, c + 1)];
};

/** Bu kenara komşu kutular (1 ya da 2) */
const EDGE_BOXES: number[][] = Array.from({ length: EDGE_COUNT }, () => []);
for (let b = 0; b < N * N; b++) for (const e of boxEdges(b)) EDGE_BOXES[e].push(b);

const sidesOf = (edges: (Seat | null)[], b: number) => boxEdges(b).filter((e) => edges[e] !== null).length;

function outcome(s: DotsState): Outcome | null {
  if (s.boxes.some((b) => b === null)) return null;
  const [a, b] = s.score;
  return { winner: a === b ? null : a > b ? 0 : 1 };
}

function apply(s: DotsState, seat: Seat, e: number): DotsState | null {
  if (s.turn !== seat || s.edges[e] !== null || outcome(s)) return null;
  const edges = s.edges.slice();
  edges[e] = seat;
  const boxes = s.boxes.slice();
  const score: [number, number] = [s.score[0], s.score[1]];
  let closed = 0;
  for (const b of EDGE_BOXES[e]) {
    if (boxes[b] === null && sidesOf(edges, b) === 4) {
      boxes[b] = seat;
      score[seat]++;
      closed++;
    }
  }
  return { edges, boxes, score, turn: closed ? seat : other(seat), last: e };
}

/* ───────── Bot ───────── */

const free = (s: DotsState) => s.edges.flatMap((v, i) => (v === null ? [i] : []));

/** Çizilince bir kutuya üçüncü kenarı vermeyen ("güvenli") kenar mı */
const safe = (s: DotsState, e: number) => EDGE_BOXES[e].every((b) => s.boxes[b] !== null || sidesOf(s.edges, b) < 2);

/** Kutuyu kapatan kenar (kutunun üç kenarı varsa eksik olanı) */
function capturing(s: DotsState) {
  return free(s).filter((e) => EDGE_BOXES[e].some((b) => s.boxes[b] === null && sidesOf(s.edges, b) === 3));
}

/** Bu kenar çizilince rakibin art arda kaç kutu alabileceği (açgözlü benzetim) */
function giveaway(s: DotsState, seat: Seat, e: number) {
  let t = apply(s, seat, e);
  if (!t) return Infinity;
  const opp = other(seat);
  const before = t.score[opp];
  let guard = 0;
  while (t.turn === opp && !outcome(t) && guard++ < 40) {
    const cap = capturing(t);
    if (!cap.length) break;
    t = apply(t, opp, cap[0])!;
  }
  return t.score[opp] - before;
}

function bot(s: DotsState, seat: Seat, level: BotLevel): number {
  const cap = capturing(s);
  if (cap.length && (level === "zor" || Math.random() < 0.85)) return cap[0];
  const all = free(s);
  if (level === "kolay" && Math.random() < 0.3) return pickRandom(all);
  const safeOnes = all.filter((e) => safe(s, e));
  if (safeOnes.length) return pickRandom(safeOnes);
  // Güvenli kenar kalmadı: rakibe en az kutu bırakan kenarı seç
  let best = Infinity;
  let picks: number[] = [];
  for (const e of all) {
    const g = giveaway(s, seat, e);
    if (g < best) {
      best = g;
      picks = [e];
    } else if (g === best) picks.push(e);
  }
  return pickRandom(picks);
}

export const dotsEngine: Engine<DotsState, number> = {
  id: "kutu",
  init: (starter) => ({
    edges: Array(EDGE_COUNT).fill(null),
    boxes: Array(N * N).fill(null),
    turn: starter,
    score: [0, 0],
  }),
  turn: (s) => s.turn,
  parse: (m) => (Number.isInteger(m) && (m as number) >= 0 && (m as number) < EDGE_COUNT ? (m as number) : null),
  apply,
  outcome,
  bot,
};
