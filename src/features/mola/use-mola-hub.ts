"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/stores/workspace";
import { ENGINES } from "./games";
import { other, type BotLevel, type DuelGame, type Seat } from "./games/engine";
import type { MolaAction, MolaEvent, MolaState } from "./protocol";

/**
 * Mola odası bağlantısı: SSE ile durumu dinler, komutları POST eder.
 * `live`: sunucuya bağlı mı (değilse arkadaşla oyun kapalı görünür, botla oyun hep çalışır).
 */
export function useMolaHub() {
  const toast = useWorkspace((s) => s.toast);
  const [state, setState] = useState<MolaState | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const es = new EventSource("/api/mola/events");
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    es.onmessage = (e) => {
      let ev: MolaEvent;
      try {
        ev = JSON.parse(e.data) as MolaEvent;
      } catch {
        return;
      }
      if (ev.t === "state") {
        setLive(true);
        setState(ev.state);
      } else if (ev.t === "notice") toast(ev.text, "info");
    };
    return () => es.close();
  }, [toast]);

  const send = useCallback(
    async (act: MolaAction) => {
      try {
        const res = await fetch("/api/mola", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(act),
        });
        const json = (await res.json().catch(() => null)) as { ok: boolean; error?: string } | null;
        if (!json?.ok) toast(json?.error ?? "Bağlantı koptu, tekrar dene", "info");
        return !!json?.ok;
      } catch {
        toast("Bağlantı koptu, tekrar dene", "info");
        return false;
      }
    },
    [toast],
  );

  return { state, live, send };
}

export type MolaHubApi = ReturnType<typeof useMolaHub>;

/** Botla oyun (tamamen tarayıcıda): sen her zaman 0. koltuktasın, rövanşta başlayan değişir. */
export function useBotMatch(game: DuelGame, level: BotLevel, onWin: () => void) {
  const eng = ENGINES[game];
  const [starter, setStarter] = useState<Seat>(0);
  const [state, setState] = useState<unknown>(() => eng.init(0));
  const [tally, setTally] = useState({ you: 0, them: 0, draw: 0 });
  const [seq, setSeq] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const onWinRef = useRef(onWin);
  useEffect(() => {
    onWinRef.current = onWin;
  });

  const outcome = eng.outcome(state);
  // Sıra bottaysa "düşünüyor"
  const thinking = !outcome && eng.turn(state) === 1;

  const settle = useCallback(
    (s: unknown) => {
      const o = eng.outcome(s);
      if (!o) return;
      if (o.winner === 0) {
        setTally((t) => ({ ...t, you: t.you + 1 }));
        onWinRef.current();
      } else if (o.winner === 1) setTally((t) => ({ ...t, them: t.them + 1 }));
      else setTally((t) => ({ ...t, draw: t.draw + 1 }));
    },
    [eng],
  );

  // Sıra bottaysa düşünüp oynar (Nokta Kutu'da kutu kapatınca art arda oynayabilir)
  useEffect(() => {
    if (eng.outcome(state) || eng.turn(state) !== 1) return;
    timer.current = setTimeout(
      () => {
        const next = eng.apply(state, 1, eng.bot(state, 1, level));
        if (!next) return;
        setState(next);
        setSeq((n) => n + 1);
        settle(next);
      },
      game === "kutu" ? 380 + Math.random() * 320 : 520 + Math.random() * 420,
    );
    return () => clearTimeout(timer.current);
  }, [state, eng, level, game, settle]);

  const play = (m: number) => {
    if (thinking || outcome) return false;
    const next = eng.apply(state, 0, m);
    if (!next) return false;
    setState(next);
    setSeq((n) => n + 1);
    settle(next);
    return true;
  };

  const rematch = () => {
    clearTimeout(timer.current);
    const s = other(starter);
    setStarter(s);
    setState(eng.init(s));
    setSeq((n) => n + 1);
  };

  const reset = () => {
    clearTimeout(timer.current);
    setStarter(0);
    setState(eng.init(0));
    setTally({ you: 0, them: 0, draw: 0 });
    setSeq((n) => n + 1);
  };

  return { state, outcome, turn: eng.turn(state) as Seat, thinking, tally, play, rematch, reset, seq };
}
