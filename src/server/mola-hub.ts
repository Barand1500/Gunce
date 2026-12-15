import "server-only";
import { randomUUID } from "node:crypto";
import { DUEL_GAMES, other, type DuelGame, type Seat } from "@/features/mola/games/engine";
import { DUEL_DATIVE, ENGINES } from "@/features/mola/games";
import type { DuelPerson, Invite, Match, MolaAction, MolaEvent, MolaState, Wins } from "@/features/mola/protocol";

/**
 * Mola odası düello merkezi — bellek içinde, tek Node süreci (PM2) için.
 *
 * - Bağlantılar SSE'dir; bir kişi birden çok sekmeden bağlanabilir (hepsine aynı durum gider).
 * - Hamleyi sunucu motorla doğrular: sırası olmayan ya da kurala uymayan hamle reddedilir.
 * - Oyun sürerken bir taraf LEFT_MS boyunca hiç bağlı olmazsa oyun diğerinin galibiyetiyle biter.
 * - globalThis'te tutulur: geliştirmede sıcak yenilemede (HMR) oyunlar sıfırlanmaz.
 *
 * TODO(Aşama 8): birden çok süreç olursa durum Redis gibi ortak bir yere; galibiyetler veritabanına.
 */

type Sub = { key: string; user: DuelPerson; send: (ev: MolaEvent) => void; close: () => void };
type Result = { ok: true } | { ok: false; error: string };

const INVITE_TTL_MS = 10 * 60_000;
const LEFT_MS = 25_000;

const firstName = (n: string) => n.split(" ")[0];

class MolaHub {
  subs = new Map<string, Sub>();
  invites = new Map<string, Invite>();
  matches = new Map<string, Match>();
  /** kişi → içinde olduğu eşleşme */
  playing = new Map<string, string>();
  leftTimers = new Map<string, ReturnType<typeof setTimeout>>();
  wins: Wins = Object.fromEntries(DUEL_GAMES.map((g) => [g, {}])) as Wins;

  /* ───────── Bağlantı ───────── */

  subscribe(sub: Sub) {
    this.subs.set(sub.key, sub);
    const t = this.leftTimers.get(sub.user.id);
    if (t) {
      clearTimeout(t);
      this.leftTimers.delete(sub.user.id);
    }
    this.everyone();
  }

  unsubscribe(sub: Sub) {
    if (this.subs.get(sub.key) !== sub) return;
    this.subs.delete(sub.key);
    const uid = sub.user.id;
    if (!this.isOnline(uid) && this.playing.has(uid)) {
      this.leftTimers.set(
        uid,
        setTimeout(() => {
          this.leftTimers.delete(uid);
          if (!this.isOnline(uid)) this.abandon(uid);
        }, LEFT_MS),
      );
    }
    this.everyone();
  }

  isOnline(uid: string) {
    for (const s of this.subs.values()) if (s.user.id === uid) return true;
    return false;
  }

  /* ───────── Durum ───────── */

  private sweep() {
    const now = Date.now();
    for (const [id, inv] of this.invites) if (now - inv.at > INVITE_TTL_MS) this.invites.delete(id);
  }

  stateFor(uid: string): MolaState {
    this.sweep();
    const mid = this.playing.get(uid);
    return {
      me: uid,
      online: [...new Set([...this.subs.values()].map((s) => s.user.id))],
      invites: [...this.invites.values()].filter((i) => i.from.id === uid || i.to.id === uid),
      match: (mid && this.matches.get(mid)) || null,
      wins: this.wins,
    };
  }

  private push(uid: string) {
    const state = this.stateFor(uid);
    for (const s of this.subs.values()) if (s.user.id === uid) s.send({ t: "state", state });
  }

  private notice(uid: string, text: string) {
    for (const s of this.subs.values()) if (s.user.id === uid) s.send({ t: "notice", text });
  }

  private everyone() {
    for (const uid of new Set([...this.subs.values()].map((s) => s.user.id))) this.push(uid);
  }

  private win(game: DuelGame, uid: string) {
    this.wins[game][uid] = (this.wins[game][uid] ?? 0) + 1;
  }

  /** Bağlantısı uzun süre kopan oyuncu: oyun rakibin galibiyetiyle biter */
  private abandon(uid: string) {
    const mid = this.playing.get(uid);
    const m = mid && this.matches.get(mid);
    if (!m) return;
    if (!m.over) {
      const seat: Seat = m.seats[0].id === uid ? 0 : 1;
      this.finish(m, other(seat), "left");
    }
    this.playing.delete(uid);
    const opp = m.seats.find((p) => p.id !== uid)!;
    this.notice(opp.id, `${firstName(m.seats.find((p) => p.id === uid)!.name)} odadan ayrıldı`);
    this.everyone();
  }

  private finish(m: Match, winner: Seat | null, endedBy?: Match["endedBy"], line?: number[]) {
    m.over = true;
    m.winner = winner;
    m.line = line;
    m.endedBy = endedBy;
    if (winner === null) m.draws++;
    else {
      m.score[winner]++;
      this.win(m.game, m.seats[winner].id);
    }
  }

  /* ───────── Komutlar ───────── */

  handle(me: DuelPerson, act: MolaAction): Result {
    const res = this.run(me, act);
    this.everyone();
    return res;
  }

  private run(me: DuelPerson, act: MolaAction): Result {
    switch (act.a) {
      case "invite": {
        if (act.to === me.id) return { ok: false, error: "Kendine meydan okuyamazsın 🙂" };
        // Aynı kişiye aynı oyun için bekleyen davet tekrar açılmaz
        for (const i of this.invites.values())
          if (i.from.id === me.id && i.to.id === act.to && i.game === act.game) return { ok: true };
        const inv: Invite = { id: randomUUID(), game: act.game, from: me, to: { id: act.to, name: act.toName }, at: Date.now() };
        this.invites.set(inv.id, inv);
        this.notice(act.to, `${firstName(me.name)} seni ${DUEL_DATIVE[act.game]} çağırıyor`);
        return { ok: true };
      }
      case "cancel": {
        const inv = this.invites.get(act.id);
        if (inv?.from.id !== me.id) return { ok: false, error: "Davet bulunamadı" };
        this.invites.delete(act.id);
        return { ok: true };
      }
      case "decline": {
        const inv = this.invites.get(act.id);
        if (inv?.to.id !== me.id) return { ok: false, error: "Davet bulunamadı" };
        this.invites.delete(act.id);
        this.notice(inv.from.id, `${firstName(me.name)} şimdilik oynayamıyor`);
        return { ok: true };
      }
      case "accept": {
        const inv = this.invites.get(act.id);
        if (inv?.to.id !== me.id) return { ok: false, error: "Davet artık geçerli değil" };
        for (const uid of [inv.from.id, me.id]) {
          const cur = this.playing.get(uid);
          const m = cur && this.matches.get(cur);
          if (m && !m.over)
            return { ok: false, error: uid === me.id ? "Önce süren oyununu bitir" : `${firstName(inv.from.name)} şu an başka bir oyunda` };
        }
        this.invites.delete(inv.id);
        // Bu iki kişi arasındaki diğer davetler de düşer
        for (const [id, i] of this.invites)
          if ([i.from.id, i.to.id].includes(inv.from.id) && [i.from.id, i.to.id].includes(me.id)) this.invites.delete(id);
        for (const uid of [inv.from.id, me.id]) this.leave(uid);
        // Meydan okuyan başlar
        const m: Match = {
          id: randomUUID(),
          game: inv.game,
          seats: [inv.from, me],
          state: ENGINES[inv.game].init(0),
          score: [0, 0],
          draws: 0,
          over: false,
          winner: null,
          rematch: [false, false],
          seq: 0,
        };
        this.matches.set(m.id, m);
        this.playing.set(inv.from.id, m.id);
        this.playing.set(me.id, m.id);
        this.notice(inv.from.id, `${firstName(me.name)} kabul etti, ilk hamle senin`);
        return { ok: true };
      }
      case "move": {
        const m = this.matches.get(act.matchId);
        const seat = m ? this.seatOf(m, me.id) : null;
        if (!m || seat === null) return { ok: false, error: "Oyun bulunamadı" };
        if (m.over) return { ok: false, error: "Oyun bitti" };
        const eng = ENGINES[m.game];
        const mv = eng.parse(act.move);
        const next = mv === null ? null : eng.apply(m.state, seat, mv);
        if (!next) return { ok: false, error: "Sıra sende değil ya da bu hamle olmaz" };
        m.state = next;
        m.seq++;
        const o = eng.outcome(next);
        if (o) this.finish(m, o.winner, undefined, o.line);
        return { ok: true };
      }
      case "resign": {
        const m = this.matches.get(act.matchId);
        const seat = m ? this.seatOf(m, me.id) : null;
        if (!m || seat === null || m.over) return { ok: false, error: "Oyun bulunamadı" };
        this.finish(m, other(seat), "resign");
        m.seq++;
        return { ok: true };
      }
      case "rematch": {
        const m = this.matches.get(act.matchId);
        const seat = m ? this.seatOf(m, me.id) : null;
        if (!m || seat === null || !m.over) return { ok: false, error: "Oyun bulunamadı" };
        const opp = m.seats[other(seat)];
        if (this.playing.get(opp.id) !== m.id) return { ok: false, error: `${firstName(opp.name)} masadan kalktı` };
        m.rematch[seat] = true;
        if (m.rematch[0] && m.rematch[1]) {
          // Rövanşta sıra öbür tarafa geçer: toplam oyun sayısının paritesine göre
          const played = m.score[0] + m.score[1] + m.draws;
          m.state = ENGINES[m.game].init((played % 2) as Seat);
          m.over = false;
          m.winner = null;
          m.line = undefined;
          m.endedBy = undefined;
          m.rematch = [false, false];
          m.seq++;
        } else this.notice(opp.id, `${firstName(me.name)} rövanş istiyor`);
        return { ok: true };
      }
      case "leave": {
        const m = this.matches.get(act.matchId);
        if (!m || this.seatOf(m, me.id) === null) return { ok: true };
        if (!m.over) {
          this.finish(m, other(this.seatOf(m, me.id)!), "left");
          m.seq++;
        }
        this.leave(me.id);
        return { ok: true };
      }
      case "botWin":
        this.win(act.game, me.id);
        return { ok: true };
    }
  }

  private seatOf(m: Match, uid: string): Seat | null {
    return m.seats[0].id === uid ? 0 : m.seats[1].id === uid ? 1 : null;
  }

  /** Kişiyi masasından kaldırır; masada kimse kalmazsa eşleşme silinir */
  private leave(uid: string) {
    const mid = this.playing.get(uid);
    if (!mid) return;
    this.playing.delete(uid);
    const m = this.matches.get(mid);
    if (m && !m.seats.some((p) => this.playing.get(p.id) === mid)) this.matches.delete(mid);
    else if (m) {
      m.rematch = [false, false];
      const opp = m.seats.find((p) => p.id !== uid);
      if (opp) this.notice(opp.id, `${firstName(m.seats.find((p) => p.id === uid)!.name)} masadan kalktı`);
    }
  }
}

const g = globalThis as unknown as { __gunceMolaHub?: MolaHub };
if (g.__gunceMolaHub) Object.setPrototypeOf(g.__gunceMolaHub, MolaHub.prototype); // HMR: durumu koru, kodu yenile
export const molaHub = g.__gunceMolaHub ?? (g.__gunceMolaHub = new MolaHub());
