import { connect4Engine } from "./connect4";
import { dotsEngine } from "./dots";
import type { DuelGame, Engine } from "./engine";
import { xoxEngine } from "./xox";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyEngine = Engine<any, number>;

export const ENGINES: Record<DuelGame, AnyEngine> = {
  xox: xoxEngine,
  dortbagla: connect4Engine,
  kutu: dotsEngine,
};

export const DUEL_LABEL: Record<DuelGame, string> = {
  xox: "XOX",
  dortbagla: "Dört Bağla",
  kutu: "Nokta Kutu",
};

/** "Dört Bağla'ya", "XOX'a", "Nokta Kutu'ya" */
export const DUEL_DATIVE: Record<DuelGame, string> = {
  xox: "XOX'a",
  dortbagla: "Dört Bağla'ya",
  kutu: "Nokta Kutu'ya",
};
