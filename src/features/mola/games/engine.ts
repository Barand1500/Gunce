/**
 * Düello oyunlarının ortak sözleşmesi. Motorlar saftır (yan etkisiz, JSON'a dönüşebilir durum):
 * aynı kod tarayıcıda (botla oyun) ve sunucuda (arkadaşla oyun, hamle doğrulama) çalışır.
 */

export type Seat = 0 | 1;
export type BotLevel = "kolay" | "zor";
export type DuelGame = "xox" | "dortbagla" | "kutu";

export const DUEL_GAMES: DuelGame[] = ["xox", "dortbagla", "kutu"];
export const isDuelGame = (v: unknown): v is DuelGame => typeof v === "string" && (DUEL_GAMES as string[]).includes(v);

export type Outcome = {
  /** Kazanan koltuk; berabereyse null */
  winner: Seat | null;
  /** Kazanan çizginin hücreleri (XOX, Dört Bağla) */
  line?: number[];
};

export interface Engine<S, M> {
  id: DuelGame;
  /** starter: ilk hamleyi yapan koltuk (rövanşta sıra değişir) */
  init(starter: Seat): S;
  turn(s: S): Seat;
  /** İstemciden gelen hamleyi doğrular; geçersizse null */
  parse(m: unknown): M | null;
  /** Kurala uymayan hamlede null döner */
  apply(s: S, seat: Seat, m: M): S | null;
  outcome(s: S): Outcome | null;
  bot(s: S, seat: Seat, level: BotLevel): M;
}

export const other = (s: Seat): Seat => (s === 0 ? 1 : 0);

export const pickRandom = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];
