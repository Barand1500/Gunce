"use client";

import { useWorkspace } from "@/stores/workspace";
import type { ClientMessage, Participant, RoomSnapshot } from "./protocol";
import { colorFor, REACTIONS } from "./protocol";
import { useMeetStore } from "./store";
import type { MeetEngine } from "./engine";

/**
 * Gösterim modu — tek başına denerken odayı canlı gösterir.
 * Ekipten 4 kişi "katılır", sırayla konuşur (avatar halkası dalgalanır), tepki atar, el kaldırır;
 * biri tuvalden üretilmiş sahte bir ekran paylaşır ve üzerinde lazer imleciyle gezinir.
 * Sunucuya hiçbir şey gönderilmez.
 */

const LINES = [
  "Ekranı görebiliyor musunuz?",
  "Ödeme ekranındaki butonu biraz büyütelim mi?",
  "Bu sprintte bitiyor 👍",
  "Ben not alıyorum",
  "Mobilde de aynı mı görünüyor?",
  "Harika olmuş!",
];

export class DemoDriver {
  room!: RoomSnapshot;
  timer: ReturnType<typeof setInterval> | null = null;
  speaking = new Map<string, number>();
  talker: string | null = null;
  talkUntil = 0;
  canvas: HTMLCanvasElement | null = null;
  raf = 0;
  tick = 0;
  pointerT = 0;

  constructor(
    private engine: MeetEngine,
    private users: { id: string; name: string }[],
  ) {}

  start(title: string, me: Omit<Participant, "joinedAt" | "sharing" | "hand">) {
    const now = Date.now();
    const fakes = this.users.filter((u) => u.id !== me.userId).slice(0, 4);
    const participants: Participant[] = [
      { ...me, joinedAt: now, sharing: false, hand: false },
      ...fakes.map((u, i) => ({
        sid: `demo-${u.id}`,
        userId: u.id,
        name: u.name,
        joinedAt: now + i + 1,
        muted: i === 3,
        camera: false,
        sharing: false,
        hand: false,
        streams: { screen: `demo-screen-${u.id}` },
      })),
    ];
    this.room = {
      id: "demo",
      title,
      hostSid: me.sid,
      hostUserId: me.userId,
      createdAt: now,
      locked: false,
      allowShare: true,
      recording: false,
      huddle: false,
      participants,
    };
    this.push();

    // Biri birkaç saniye sonra ekran paylaşır
    const sharer = participants[2] ?? participants[1];
    if (sharer && sharer.sid !== me.sid) setTimeout(() => this.startFakeShare(sharer.sid), 2500);

    this.timer = setInterval(() => this.step(), 700);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    cancelAnimationFrame(this.raf);
    this.canvas = null;
  }

  levels() {
    const out: Record<string, number> = {};
    const t = performance.now();
    if (!this.room) return out; // gösterim bitti, zamanlayıcının son turu
    for (const p of this.room.participants) {
      if (!p.sid.startsWith("demo-")) continue;
      out[p.sid] = p.sid === this.talker && !p.muted ? 0.35 + Math.abs(Math.sin(t / 110 + p.joinedAt)) * 0.55 : 0;
    }
    return out;
  }

  private push() {
    this.room = { ...this.room, participants: [...this.room.participants] };
    this.engine.demoRoom(this.room);
  }

  private fakes() {
    return this.room.participants.filter((p) => p.sid.startsWith("demo-"));
  }

  private step() {
    this.tick++;
    const now = Date.now();
    const fakes = this.fakes();
    if (!fakes.length) return;
    if (now > this.talkUntil) {
      const speakers = fakes.filter((f) => !f.muted);
      this.talker = Math.random() < 0.25 || !speakers.length ? null : speakers[Math.floor(Math.random() * speakers.length)].sid;
      this.talkUntil = now + 1800 + Math.random() * 3000;
    }
    if (Math.random() < 0.12) {
      const f = fakes[Math.floor(Math.random() * fakes.length)];
      this.engine.pushReaction(f.sid, REACTIONS[Math.floor(Math.random() * REACTIONS.length)]);
    }
    if (this.tick === 6 || (this.tick > 6 && Math.random() < 0.04)) {
      const f = fakes[fakes.length - 1];
      this.set(f.sid, { hand: !f.hand });
      if (!f.hand) useWorkspace.getState().toast(`✋ ${f.name.split(" ")[0]} söz istiyor`, "info");
    }
    if (this.tick % 11 === 4) {
      const f = fakes[Math.floor(Math.random() * fakes.length)];
      useMeetStore.setState((s) => ({
        chat: [...s.chat, { id: `demo-${now}`, sid: f.sid, userId: f.userId, name: f.name, text: LINES[Math.floor(Math.random() * LINES.length)], at: now }],
        chatUnread: s.panel === "chat" ? 0 : s.chatUnread + 1,
      }));
      this.engine.counters.messages++;
    }
  }

  private set(sid: string, patch: Partial<Participant>) {
    this.room.participants = this.room.participants.map((p) => (p.sid === sid ? { ...p, ...patch } : p));
    this.push();
  }

  /** Tuvalden "ekran paylaşımı": küçük bir pano tasarımı + hareket eden imleç */
  private startFakeShare(sid: string) {
    const p = this.room.participants.find((x) => x.sid === sid);
    if (!p) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    this.canvas = canvas;
    const g = canvas.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const c = (v: string, f: string) => css.getPropertyValue(v).trim() || f;
    const colors = { bg: "#f6efe4", card: "#fffaf3", ink: "#2a1d16", muted: "#9b8b7e", p: c("--chart-1", "#c2573a"), t: c("--chart-3", "#3f7d8c"), g: c("--chart-4", "#4e8a5b"), s: c("--chart-2", "#d9b98c") };
    const draw = (time: number) => {
      if (!this.canvas) return;
      g.fillStyle = colors.bg;
      g.fillRect(0, 0, 1280, 720);
      // Kenar çubuğu
      g.fillStyle = colors.card;
      round(g, 32, 32, 220, 656, 24);
      g.fillStyle = colors.p;
      round(g, 56, 64, 172, 40, 14);
      for (let i = 0; i < 7; i++) {
        g.fillStyle = i === 1 ? "#efe4d4" : "transparent";
        if (i === 1) round(g, 56, 130 + i * 52, 172, 40, 12);
        g.fillStyle = colors.muted;
        round(g, 72, 144 + i * 52, 110, 12, 6);
      }
      // Başlık
      g.fillStyle = colors.ink;
      g.font = "600 38px system-ui, sans-serif";
      g.fillText("Kasa Pro v3 · Ödeme ekranı", 288, 92);
      g.fillStyle = colors.muted;
      g.font = "22px system-ui, sans-serif";
      g.fillText("Tasarım incelemesi — sürüm 4", 288, 128);
      // Kartlar
      const k = [colors.p, colors.t, colors.g];
      for (let i = 0; i < 3; i++) {
        g.fillStyle = colors.card;
        round(g, 288 + i * 316, 160, 292, 150, 22);
        g.fillStyle = k[i];
        round(g, 312 + i * 316, 188, 48, 48, 14);
        g.fillStyle = colors.ink;
        g.font = "600 40px system-ui, sans-serif";
        g.fillText(["₺48.2K", "312", "%94"][i], 312 + i * 316, 290);
      }
      // Grafik
      g.fillStyle = colors.card;
      round(g, 288, 336, 924, 352, 24);
      g.strokeStyle = colors.p;
      g.lineWidth = 6;
      g.lineCap = "round";
      g.beginPath();
      for (let x = 0; x <= 860; x += 20) {
        const y = 560 - Math.sin((x + time / 18) / 90) * 60 - x / 9;
        if (x === 0) g.moveTo(320 + x, y);
        else g.lineTo(320 + x, y);
      }
      g.stroke();
      // Ödeme butonu (vurgulanan)
      const pulse = 0.5 + Math.sin(time / 300) * 0.5;
      g.fillStyle = colors.g;
      round(g, 900, 610, 280, 56, 16);
      g.strokeStyle = `rgba(194,87,58,${0.3 + pulse * 0.5})`;
      g.lineWidth = 4;
      g.strokeRect(892, 602, 296, 72);
      g.fillStyle = "#fff";
      g.font = "600 24px system-ui, sans-serif";
      g.fillText("Ödemeyi tamamla", 940, 646);
      this.raf = requestAnimationFrame(draw);
    };
    this.raf = requestAnimationFrame(draw);
    const stream = canvas.captureStream(20);
    const screenId = stream.id;
    this.set(sid, { sharing: true, streams: { ...p.streams, screen: screenId } });
    this.engine.demoStream(sid, stream);
    // Paylaşan kişinin lazer imleci
    const color = colorFor(p.userId);
    void color;
    const move = () => {
      if (!this.canvas) return;
      this.pointerT += 0.018;
      const x = 0.68 + Math.cos(this.pointerT) * 0.14;
      const y = 0.82 + Math.sin(this.pointerT * 2) * 0.07;
      this.engine.onPointer(sid, { kind: "move", x, y });
      setTimeout(move, 60);
    };
    setTimeout(move, 600);
  }

  /** Motorun post() çağrıları gösterim modunda buraya düşer */
  handle(msg: ClientMessage): { ok: boolean; error?: string } {
    const s = useMeetStore.getState();
    const me = s.sid;
    switch (msg.type) {
      case "state":
        this.set(me, {
          ...(msg.muted !== undefined && { muted: msg.muted }),
          ...(msg.camera !== undefined && { camera: msg.camera }),
          ...(msg.sharing !== undefined && { sharing: msg.sharing }),
          ...(msg.hand !== undefined && { hand: msg.hand }),
        });
        break;
      case "react":
        this.engine.pushReaction(me, msg.emoji);
        break;
      case "chat": {
        const now = Date.now();
        useMeetStore.setState((st) => ({ chat: [...st.chat, { id: `l-${now}`, sid: me, userId: st.me!.userId, name: st.me!.name, text: msg.text, at: now }] }));
        this.engine.counters.messages++;
        break;
      }
      case "host": {
        const target = this.room.participants.find((p) => p.sid === msg.target);
        if (msg.action === "mute" && target) this.set(target.sid, { muted: true });
        if (msg.action === "muteAll") for (const f of this.fakes()) this.set(f.sid, { muted: true });
        if (msg.action === "kick" && target) {
          this.room.participants = this.room.participants.filter((p) => p.sid !== target.sid);
          this.push();
          useWorkspace.getState().toast(`${target.name.split(" ")[0]} odadan çıkarıldı`, "info");
        }
        if (msg.action === "lock" || msg.action === "unlock") {
          this.room = { ...this.room, locked: msg.action === "lock" };
          this.push();
        }
        if (msg.action === "allowShare" || msg.action === "denyShare") {
          this.room = { ...this.room, allowShare: msg.action === "allowShare" };
          this.push();
        }
        if (msg.action === "recordStart" || msg.action === "recordStop") {
          this.room = { ...this.room, recording: msg.action === "recordStart" };
          this.push();
          useWorkspace.getState().toast(msg.action === "recordStart" ? "🔴 Toplantı kaydediliyor" : "Kayıt durduruldu", "info");
        }
        if (msg.action === "transfer" && target) {
          this.room = { ...this.room, hostSid: target.sid, hostUserId: target.userId };
          this.push();
        }
        break;
      }
      case "invite":
        useWorkspace.getState().toast("Gösterim modunda davet gönderilmez", "info");
        break;
    }
    return { ok: true };
  }
}

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}
