import { z } from "zod";
import { DUEL_GAMES, type DuelGame, type Seat } from "./games/engine";

/**
 * Mola odası düelloları: arkadaşa meydan okuma, kabul, sıra tabanlı hamleler.
 * Sunucu (src/server/mola-hub.ts) hamleyi motorla doğrular; durum SSE ile iki tarafa gider.
 * Kimlik istemciden gelmez: oturumdaki kişi kullanılır.
 */

export type DuelPerson = { id: string; name: string };

export type Invite = { id: string; game: DuelGame; from: DuelPerson; to: DuelPerson; at: number };

export type Match = {
  id: string;
  game: DuelGame;
  /** seats[0] ilk koltuk; rövanşta başlayan değişir */
  seats: [DuelPerson, DuelPerson];
  // Motorun durumu (oyuna göre biçimi değişir)
  state: unknown;
  /** Seri skoru (bu eşleşmedeki galibiyetler) */
  score: [number, number];
  draws: number;
  /** Oyun bitti mi; kazanan koltuk (berabere: null) */
  over: boolean;
  winner: Seat | null;
  line?: number[];
  /** Pes etti / ayrıldı */
  endedBy?: "resign" | "left";
  rematch: [boolean, boolean];
  /** Hamle sayacı: istemci yeni hamleyi buradan anlar */
  seq: number;
};

/** Oyun başına galibiyet sayıları (botla kazanılanlar dahil) */
export type Wins = Record<DuelGame, Record<string, number>>;

export type MolaState = {
  me: string;
  online: string[];
  invites: Invite[];
  match: Match | null;
  wins: Wins;
};

export type MolaEvent = { t: "state"; state: MolaState } | { t: "notice"; text: string };

const game = z.enum(DUEL_GAMES as [DuelGame, ...DuelGame[]]);
const id = z.string().min(1).max(80);

export const molaAction = z.discriminatedUnion("a", [
  z.object({ a: z.literal("invite"), game, to: id, toName: z.string().min(1).max(80) }),
  z.object({ a: z.literal("cancel"), id }),
  z.object({ a: z.literal("decline"), id }),
  z.object({ a: z.literal("accept"), id }),
  z.object({ a: z.literal("move"), matchId: id, move: z.number().int().min(0).max(100) }),
  z.object({ a: z.literal("resign"), matchId: id }),
  z.object({ a: z.literal("rematch"), matchId: id }),
  z.object({ a: z.literal("leave"), matchId: id }),
  z.object({ a: z.literal("botWin"), game }),
]);

export type MolaAction = z.infer<typeof molaAction>;
