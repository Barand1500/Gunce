import "server-only";
import type { ClientMessage, Participant, PointerMsg, RoomSnapshot, RoomSummary, ServerEvent } from "@/features/meet/protocol";

/**
 * Toplantı sinyal merkezi — bellek içinde, tek Node süreci (PM2) için.
 *
 * - Medya buradan geçmez; yalnızca SDP/ICE aktarılır, oda durumu tutulur.
 * - Abonelikler SSE bağlantılarıdır (sekme başına bir `sid`).
 * - Bağlantı koparsa katılımcı hemen düşürülmez: GRACE_MS içinde aynı sid dönerse kaldığı yerden sürer.
 * - globalThis üzerinde tutulur ki geliştirmede sıcak yenilemede (HMR) odalar sıfırlanmasın.
 *
 * TODO(Aşama 8): birden fazla süreç/sunucu olursa bu durum Redis gibi ortak bir yere taşınmalı.
 */

type Sub = { sid: string; userId: string; name: string; send: (ev: ServerEvent) => void; close: () => void };
type Room = Omit<RoomSnapshot, "participants"> & { participants: Map<string, Participant>; invited: Set<string> };

const GRACE_MS = 10_000;
const EMPTY_ROOM_MS = 60_000;

class MeetHub {
  subs = new Map<string, Sub>();
  rooms = new Map<string, Room>();
  /** sid → oda */
  where = new Map<string, string>();
  dropTimers = new Map<string, ReturnType<typeof setTimeout>>();
  emptyTimers = new Map<string, ReturnType<typeof setTimeout>>();
  seq = 0;

  /* ───────── Abonelik ───────── */

  subscribe(sub: Sub) {
    const old = this.subs.get(sub.sid);
    if (old && old !== sub) old.close();
    this.subs.set(sub.sid, sub);
    const t = this.dropTimers.get(sub.sid);
    if (t) {
      clearTimeout(t);
      this.dropTimers.delete(sub.sid);
    }
    this.sweep();
    sub.send({ t: "hello", sid: sub.sid, rooms: this.summaries() });
    const roomId = this.where.get(sub.sid);
    const room = roomId && this.rooms.get(roomId);
    if (room) sub.send({ t: "room", room: this.snapshot(room) });
  }

  unsubscribe(sub: Sub) {
    if (this.subs.get(sub.sid) !== sub) return;
    this.subs.delete(sub.sid);
    if (!this.where.has(sub.sid)) return;
    // Kısa kopmalarda katılımcıyı tutalım
    this.dropTimers.set(
      sub.sid,
      setTimeout(() => {
        this.dropTimers.delete(sub.sid);
        if (!this.subs.has(sub.sid)) this.leave(sub.sid, "left");
      }, GRACE_MS),
    );
  }

  /* ───────── Yardımcılar ───────── */

  /** Akışı olmayan ve düşme sayacı da kurulmamış (artık) katılımcıları düşür */
  sweep() {
    for (const sid of [...this.where.keys()]) {
      if (this.subs.has(sid) || this.dropTimers.has(sid) || sid.startsWith("demo-")) continue;
      this.dropTimers.set(
        sid,
        setTimeout(() => {
          this.dropTimers.delete(sid);
          if (!this.subs.has(sid)) this.leave(sid, "left");
        }, GRACE_MS),
      );
    }
  }

  private snapshot(room: Room): RoomSnapshot {
    const { participants, invited: _invited, ...rest } = room;
    void _invited;
    return { ...rest, participants: [...participants.values()].sort((a, b) => a.joinedAt - b.joinedAt) };
  }

  summaries(): RoomSummary[] {
    return [...this.rooms.values()]
      .filter((r) => r.participants.size > 0)
      .map((r) => ({
        id: r.id,
        title: r.title,
        createdAt: r.createdAt,
        locked: r.locked,
        huddle: r.huddle,
        hostUserId: r.hostUserId,
        people: [...r.participants.values()].map((p) => ({ userId: p.userId, name: p.name })),
        invitedUserIds: [...r.invited],
      }));
  }

  private toSid(sid: string, ev: ServerEvent) {
    this.subs.get(sid)?.send(ev);
  }

  private toUser(userId: string, ev: ServerEvent) {
    for (const s of this.subs.values()) if (s.userId === userId) s.send(ev);
  }

  private toRoom(room: Room, ev: ServerEvent, except?: string) {
    for (const sid of room.participants.keys()) if (sid !== except) this.toSid(sid, ev);
  }

  private broadcastRoom(room: Room) {
    this.toRoom(room, { t: "room", room: this.snapshot(room) });
  }

  private broadcastRooms() {
    const rooms = this.summaries();
    for (const s of this.subs.values()) s.send({ t: "rooms", rooms });
  }

  private notice(room: Room, text: string, except?: string) {
    this.toRoom(room, { t: "notice", text }, except);
  }

  private firstName(name: string) {
    return name.split(" ")[0];
  }

  /* ───────── Oda yaşam döngüsü ───────── */

  private addParticipant(room: Room, sid: string, userId: string, name: string, m: { streams: Participant["streams"]; camera: boolean; muted: boolean }) {
    this.leave(sid, "left", true); // başka odadaysa çıkar
    room.participants.set(sid, {
      sid,
      userId,
      name,
      joinedAt: Date.now() + this.seq++ / 1000,
      muted: m.muted,
      camera: m.camera,
      sharing: false,
      hand: false,
      streams: m.streams,
    });
    this.where.set(sid, room.id);
    // Akışa bağlı olmayan katılımcı (sekme kapandı vb.) bekleme süresi sonunda düşer
    if (!this.subs.has(sid) && !this.dropTimers.has(sid)) {
      this.dropTimers.set(
        sid,
        setTimeout(() => {
          this.dropTimers.delete(sid);
          if (!this.subs.has(sid)) this.leave(sid, "left");
        }, GRACE_MS),
      );
    }
    const t = this.emptyTimers.get(room.id);
    if (t) {
      clearTimeout(t);
      this.emptyTimers.delete(room.id);
    }
  }

  leave(sid: string, reason: "left" | "kicked" | "ended", silent = false) {
    const roomId = this.where.get(sid);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    this.where.delete(sid);
    if (!room) return;
    const p = room.participants.get(sid);
    room.participants.delete(sid);
    if (!silent) this.toSid(sid, { t: "left", roomId, reason });
    if (p && reason !== "ended") this.notice(room, `${this.firstName(p.name)} ${reason === "kicked" ? "odadan çıkarıldı" : "ayrıldı"}`);

    if (room.participants.size === 0) {
      // Boş oda bir süre bekler (yeniden katılım), sonra silinir
      this.emptyTimers.set(
        room.id,
        setTimeout(() => {
          this.emptyTimers.delete(room.id);
          if (this.rooms.get(room.id)?.participants.size === 0) {
            this.rooms.delete(room.id);
            this.broadcastRooms();
          }
        }, EMPTY_ROOM_MS),
      );
    } else if (room.hostSid === sid) {
      // Yöneticilik en eski katılımcıya geçer
      const next = [...room.participants.values()].sort((a, b) => a.joinedAt - b.joinedAt)[0];
      room.hostSid = next.sid;
      room.hostUserId = next.userId;
      if (room.recording) room.recording = false;
      this.notice(room, `Yönetici artık ${this.firstName(next.name)}`);
    }
    this.broadcastRoom(room);
    this.broadcastRooms();
  }

  /* ───────── Mesaj işleme ───────── */

  handle(sid: string, userId: string, name: string, msg: ClientMessage): { ok: true; roomId?: string } | { ok: false; error: string } {
    const roomId = this.where.get(sid);
    const room = roomId ? this.rooms.get(roomId) : undefined;
    const isHost = !!room && room.hostSid === sid;

    switch (msg.type) {
      case "create": {
        const rid = `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const r: Room = {
          id: rid,
          title: msg.title,
          hostSid: sid,
          hostUserId: userId,
          createdAt: Date.now(),
          locked: false,
          allowShare: true,
          recording: false,
          huddle: msg.huddle ?? false,
          participants: new Map(),
          invited: new Set([userId, ...(msg.invite ?? [])]),
        };
        this.rooms.set(rid, r);
        this.addParticipant(r, sid, userId, name, { streams: msg.streams ?? {}, camera: msg.camera ?? false, muted: msg.muted ?? false });
        for (const u of msg.invite ?? []) {
          if (u !== userId) this.toUser(u, { t: "invite", roomId: rid, title: r.title, huddle: r.huddle, from: { userId, name } });
        }
        this.broadcastRoom(r);
        this.broadcastRooms();
        return { ok: true, roomId: rid };
      }

      case "join": {
        const r = this.rooms.get(msg.roomId);
        if (!r) return { ok: false, error: "Toplantı bulunamadı ya da bitti" };
        if (r.locked && !r.invited.has(userId) && !r.participants.has(sid)) return { ok: false, error: "Oda kilitli — yöneticiden davet iste" };
        const fresh = !r.participants.has(sid);
        this.addParticipant(r, sid, userId, name, { streams: msg.streams ?? {}, camera: msg.camera ?? false, muted: msg.muted ?? false });
        r.invited.add(userId);
        if (fresh) this.notice(r, `${this.firstName(name)} katıldı`, sid);
        this.broadcastRoom(r);
        this.broadcastRooms();
        return { ok: true, roomId: r.id };
      }

      case "leave":
        this.leave(sid, "left");
        return { ok: true };

      case "signal": {
        if (!room || !room.participants.has(msg.to)) return { ok: false, error: "Hedef odada değil" };
        this.toSid(msg.to, { t: "signal", from: sid, data: msg.data as never });
        return { ok: true };
      }

      case "state": {
        const p = room?.participants.get(sid);
        if (!room || !p) return { ok: false, error: "Odada değilsin" };
        if (msg.sharing && !isHost && !room.allowShare) return { ok: false, error: "Yönetici ekran paylaşımını kapattı" };
        if (msg.muted !== undefined) p.muted = msg.muted;
        if (msg.camera !== undefined) p.camera = msg.camera;
        if (msg.sharing !== undefined) p.sharing = msg.sharing;
        if (msg.hand !== undefined) {
          if (msg.hand && !p.hand) this.notice(room, `✋ ${this.firstName(p.name)} söz istiyor`, sid);
          p.hand = msg.hand;
        }
        this.broadcastRoom(room);
        return { ok: true };
      }

      case "react":
        if (!room) return { ok: false, error: "Odada değilsin" };
        this.toRoom(room, { t: "react", from: sid, emoji: msg.emoji });
        return { ok: true };

      case "chat":
        if (!room) return { ok: false, error: "Odada değilsin" };
        this.toRoom(room, { t: "chat", line: { id: `c-${Date.now().toString(36)}-${this.seq++}`, sid, userId, name, text: msg.text, at: Date.now() } });
        return { ok: true };

      case "pointer":
        if (!room) return { ok: false, error: "Odada değilsin" };
        this.toRoom(room, { t: "pointer", from: sid, msg: msg.msg as PointerMsg }, sid);
        return { ok: true };

      case "invite": {
        if (!room) return { ok: false, error: "Odada değilsin" };
        for (const u of msg.userIds) {
          room.invited.add(u);
          if (u !== userId) this.toUser(u, { t: "invite", roomId: room.id, title: room.title, huddle: room.huddle, from: { userId, name } });
        }
        this.broadcastRooms();
        return { ok: true };
      }

      case "decline": {
        const r = this.rooms.get(msg.roomId);
        if (!r) return { ok: true };
        const host = r.participants.get(r.hostSid);
        if (host) this.toSid(host.sid, { t: "notice", text: `${this.firstName(name)} ${msg.missed ? "çağrıyı cevaplamadı" : "şu an katılamıyor"}` });
        return { ok: true };
      }

      case "host": {
        if (!room) return { ok: false, error: "Odada değilsin" };
        if (!isHost) return { ok: false, error: "Bu işlem yalnızca yöneticiye açık" };
        const target = msg.target ? room.participants.get(msg.target) : undefined;
        switch (msg.action) {
          case "mute":
            if (!target) return { ok: false, error: "Kişi bulunamadı" };
            target.muted = true;
            this.toSid(target.sid, { t: "force-mute" });
            this.toSid(target.sid, { t: "notice", text: "Yönetici mikrofonunu kapattı" });
            break;
          case "muteAll":
            for (const p of room.participants.values()) {
              if (p.sid === sid) continue;
              p.muted = true;
              this.toSid(p.sid, { t: "force-mute" });
            }
            this.notice(room, "Yönetici herkesin mikrofonunu kapattı", sid);
            break;
          case "kick":
            if (!target || target.sid === sid) return { ok: false, error: "Kişi bulunamadı" };
            this.leave(target.sid, "kicked");
            return { ok: true };
          case "lock":
          case "unlock":
            room.locked = msg.action === "lock";
            this.notice(room, room.locked ? "🔒 Oda kilitlendi" : "🔓 Oda kilidi açıldı");
            this.broadcastRooms();
            break;
          case "allowShare":
          case "denyShare":
            room.allowShare = msg.action === "allowShare";
            if (!room.allowShare) {
              for (const p of room.participants.values()) if (p.sid !== sid) p.sharing = false;
            }
            this.notice(room, room.allowShare ? "Herkes ekran paylaşabilir" : "Ekranı yalnızca yönetici paylaşabilir");
            break;
          case "transfer":
            if (!target) return { ok: false, error: "Kişi bulunamadı" };
            room.hostSid = target.sid;
            room.hostUserId = target.userId;
            room.recording = false;
            this.notice(room, `👑 Yönetici artık ${this.firstName(target.name)}`);
            this.broadcastRooms();
            break;
          case "recordStart":
          case "recordStop":
            room.recording = msg.action === "recordStart";
            this.notice(room, room.recording ? "🔴 Toplantı kaydediliyor" : "Kayıt durduruldu");
            break;
          case "end": {
            for (const p of [...room.participants.keys()]) {
              room.participants.delete(p);
              this.where.delete(p);
              this.toSid(p, { t: "left", roomId: room.id, reason: "ended" });
            }
            this.rooms.delete(room.id);
            this.broadcastRooms();
            return { ok: true };
          }
        }
        this.broadcastRoom(room);
        return { ok: true };
      }
    }
  }
}

const g = globalThis as unknown as { __gunceMeetHub?: MeetHub };
if (g.__gunceMeetHub) Object.setPrototypeOf(g.__gunceMeetHub, MeetHub.prototype); // HMR: durumu koru, kodu yenile
export const meetHub = g.__gunceMeetHub ?? (g.__gunceMeetHub = new MeetHub());
