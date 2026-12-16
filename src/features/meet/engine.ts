"use client";

import { useWorkspace } from "@/stores/workspace";
import type { ClientMessage, Participant, PointerMsg, RoomSnapshot, ServerEvent, SignalData } from "./protocol";
import { colorFor } from "./protocol";
import { useLevels, useMeetStore, type PeerStats, type Quality, type Summary } from "./store";
import { DemoDriver } from "./demo";
import { audit, personName } from "@/stores/audit";

/**
 * Toplantı motoru — tarayıcıda tek örnek (singleton).
 *
 * Bağlantı: her katılımcı herkese doğrudan bağlanır (mesh, WebRTC). Çakışan teklifler
 * "perfect negotiation" deseniyle çözülür: sid'i büyük olan "kibar" taraftır.
 * Ses izi baştan eklenir (sessize alma = track.enabled). Kamera/ekran için gönderici bir kez eklenir,
 * kapatınca replaceTrack(null) ile durdurulur — yeniden müzakere gerekmez.
 *
 * NAT arkasında doğrudan bağlantı kurulamazsa TURN gerekir: NEXT_PUBLIC_TURN_URL/USER/PASS.
 */

type Peer = {
  sid: string;
  pc: RTCPeerConnection;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  queue: Promise<void>;
  senders: { mic?: RTCRtpSender; cam?: RTCRtpSender; screen?: RTCRtpSender };
  audio?: HTMLAudioElement;
};

type Analyser = { node: AnalyserNode; src: MediaStreamAudioSourceNode; buf: Uint8Array<ArrayBuffer> };

const ICE: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];
if (process.env.NEXT_PUBLIC_TURN_URL) {
  ICE.push({
    urls: process.env.NEXT_PUBLIC_TURN_URL,
    username: process.env.NEXT_PUBLIC_TURN_USER,
    credential: process.env.NEXT_PUBLIC_TURN_PASS,
  });
}

const set = useMeetStore.setState;
const get = useMeetStore.getState;
const toast = (text: string, tone: "success" | "info" = "info") => useWorkspace.getState().toast(text, tone);

let reactionSeq = 0;

class MeetEngine {
  es: EventSource | null = null;
  peers = new Map<string, Peer>();
  // Sunucuda (ilk çizim) MediaStream yok; motor orada yalnızca okunur, kullanılmaz
  micBox = box();
  camBox = box();
  screenBox = box();
  micTrack: MediaStreamTrack | null = null;
  camTrack: MediaStreamTrack | null = null;
  screenTrack: MediaStreamTrack | null = null;
  ctx: AudioContext | null = null;
  analysers = new Map<string, Analyser>();
  levelTimer: ReturnType<typeof setInterval> | null = null;
  statsTimer: ReturnType<typeof setInterval> | null = null;
  recorder: MediaRecorder | null = null;
  recChunks: Blob[] = [];
  recDest: MediaStreamAudioDestinationNode | null = null;
  seen = new Map<string, { userId: string; name: string }>();
  counters = { messages: 0, reactions: 0 };
  demo: DemoDriver | null = null;
  users: { id: string; name: string }[] = [];

  /* ───────── Bağlantı (SSE) ───────── */

  connect(me: { userId: string; name: string }, sid: string, users: { id: string; name: string }[]) {
    this.users = users;
    const cur = get();
    if (this.es && cur.me?.userId === me.userId && cur.sid === sid) return;
    if (cur.room && !cur.demo) void this.leave();
    this.es?.close();
    set({ me, sid, connected: false });
    const q = new URLSearchParams({ me: me.userId, sid, name: me.name });
    const es = new EventSource(`/api/meet/events?${q}`);
    this.es = es;
    es.onopen = () => set({ connected: true });
    es.onerror = () => set({ connected: false }); // EventSource kendiliğinden yeniden bağlanır
    es.onmessage = (e) => {
      try {
        this.onEvent(JSON.parse(e.data) as ServerEvent);
      } catch (err) {
        console.warn("Toplantı olayı işlenemedi", err);
      }
    };
  }

  async post(msg: ClientMessage): Promise<{ ok: boolean; error?: string; roomId?: string }> {
    if (this.demo) return this.demo.handle(msg);
    const { me, sid } = get();
    if (!me) return { ok: false, error: "Kimlik yok" };
    try {
      const res = await fetch("/api/meet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sid, me: me.userId, name: me.name, msg }),
      });
      return await res.json();
    } catch {
      return { ok: false, error: "Bağlantı sorunu" };
    }
  }

  onEvent(ev: ServerEvent) {
    switch (ev.t) {
      case "hello":
      case "rooms":
        set({ rooms: ev.rooms });
        break;
      case "room":
        this.applyRoom(ev.room);
        break;
      case "signal":
        this.onSignal(ev.from, ev.data);
        break;
      case "react":
        this.pushReaction(ev.from, ev.emoji);
        break;
      case "chat": {
        this.counters.messages++;
        const s = get();
        set({
          chat: [...s.chat, ev.line].slice(-200),
          chatUnread: s.panel === "chat" || ev.line.sid === s.sid ? 0 : s.chatUnread + 1,
        });
        break;
      }
      case "pointer":
        this.onPointer(ev.from, ev.msg);
        break;
      case "invite": {
        const s = get();
        if (s.room?.id === ev.roomId) break;
        set({ incoming: { roomId: ev.roomId, title: ev.title, huddle: ev.huddle, from: ev.from, at: Date.now() } });
        break;
      }
      case "left":
        if (get().room?.id === ev.roomId) {
          if (ev.reason === "ended") toast("Toplantı yönetici tarafından bitirildi");
          if (ev.reason === "kicked") toast("Yönetici seni toplantıdan çıkardı");
          this.teardown(ev.reason);
        }
        break;
      case "notice":
        toast(ev.text, ev.tone ?? "info");
        break;
      case "force-mute":
        this.setMic(false, true);
        break;
    }
  }

  /* ───────── Oda ───────── */

  applyRoom(room: RoomSnapshot) {
    const s = get();
    const mine = room.participants.find((p) => p.sid === s.sid);
    if (!mine) return; // ben bu odada değilim (eski olay)
    for (const p of room.participants) this.seen.set(p.sid, { userId: p.userId, name: p.name });
    set({ room });

    // Yönetici paylaşımı kapattıysa ve ben yönetici değilsem paylaşımı durdur
    if (!room.allowShare && room.hostSid !== s.sid && s.sharing) void this.stopShare(true);

    if (this.demo) return;
    const ids = new Set(room.participants.map((p) => p.sid));
    for (const p of room.participants) if (p.sid !== s.sid && !this.peers.has(p.sid)) this.ensurePeer(p.sid);
    for (const sid of [...this.peers.keys()]) if (!ids.has(sid)) this.closePeer(sid);
  }

  async create(title: string, invite: string[] = [], huddle = false) {
    set({ joining: true, error: null });
    await this.prepareLocal();
    const s = get();
    const res = await this.post({
      type: "create",
      title,
      invite,
      huddle,
      streams: this.streamIds(),
      camera: !!this.camTrack,
      muted: !s.micOn,
    });
    set({ joining: false });
    if (!res.ok) {
      set({ error: res.error ?? "Toplantı açılamadı" });
      this.releaseLocal();
      return null;
    }
    this.onJoined();
    if (!this.demo)
      audit("meet.start", { type: "meet", id: res.roomId ?? "oda", name: title || "Toplantı" }, [
        ...(huddle ? ["Hızlı sesli arama"] : []),
        ...(invite.length ? [`Çağrılan: ${invite.map((u) => personName(u).split(" ")[0]).join(", ")}`] : []),
      ]);
    return res.roomId ?? null;
  }

  async join(roomId: string) {
    if (get().room?.id === roomId) return true;
    if (get().room) await this.leave();
    set({ joining: true, error: null });
    await this.prepareLocal();
    const s = get();
    const res = await this.post({
      type: "join",
      roomId,
      streams: this.streamIds(),
      camera: !!this.camTrack,
      muted: !s.micOn,
    });
    set({ joining: false });
    if (!res.ok) {
      set({ error: res.error ?? "Katılınamadı" });
      toast(res.error ?? "Katılınamadı");
      this.releaseLocal();
      return false;
    }
    this.onJoined();
    return true;
  }

  /** Gösterim modu: sunucusuz, sahte katılımcılarla */
  async startDemo(title: string) {
    if (get().room) await this.leave();
    set({ joining: true, error: null });
    await this.prepareLocal();
    const s = get();
    this.demo = new DemoDriver(this, this.users);
    this.demo.start(title, {
      sid: s.sid,
      userId: s.me!.userId,
      name: s.me!.name,
      streams: this.streamIds(),
      camera: !!this.camTrack,
      muted: !s.micOn,
    });
    set({ joining: false, demo: true });
    this.onJoined();
  }

  private onJoined() {
    this.counters = { messages: 0, reactions: 0 };
    this.seen.clear();
    set({
      joinedAt: Date.now(),
      chat: [],
      chatUnread: 0,
      strokes: [],
      pointers: {},
      reactions: [],
      summary: null,
      hand: false,
      incoming: null,
    });
    this.startLevels();
    if (!this.demo) this.startStats();
  }

  async leave() {
    const { room } = get();
    if (!room) return;
    if (this.recorder) this.stopRecording(false);
    if (!this.demo) await this.post({ type: "leave" });
    this.teardown("left");
  }

  async endForAll() {
    if (this.recorder) this.stopRecording(false);
    const room = get().room;
    if (room && !this.demo)
      audit("meet.end", { type: "meet", id: room.id, name: room.title || "Toplantı" }, ["Herkes için bitirildi"]);
    await this.post({ type: "host", action: "end" });
    if (this.demo) this.teardown("ended");
  }

  teardown(reason: Summary["reason"]) {
    const s = get();
    if (s.room) {
      set({
        summary: {
          title: s.room.title,
          startedAt: s.joinedAt,
          endedAt: Date.now(),
          people: [...new Map([...this.seen.values()].map((p) => [p.userId, p])).values()],
          reason,
          messages: this.counters.messages,
          reactions: this.counters.reactions,
          lines: s.chat
            .filter((l) => l.text.trim().length >= 3)
            .slice(-4)
            .map((l) => ({ name: l.name, text: l.text.trim().slice(0, 200) })),
        },
      });
    }
    if (this.recorder) this.stopRecording(false);
    this.demo?.stop();
    this.demo = null;
    for (const sid of [...this.peers.keys()]) this.closePeer(sid);
    this.releaseLocal();
    if (this.levelTimer) clearInterval(this.levelTimer);
    if (this.statsTimer) clearInterval(this.statsTimer);
    this.levelTimer = this.statsTimer = null;
    for (const a of this.analysers.values()) a.src.disconnect();
    this.analysers.clear();
    useLevels.setState({ levels: {} });
    set({
      room: null,
      demo: false,
      remote: {},
      stats: {},
      quality: "unknown",
      sharing: false,
      hand: false,
      recording: false,
      panel: null,
    });
  }

  /* ───────── Bekleme ekranı önizlemesi ───────── */

  /** Katılmadan önce mikrofon/kamerayı dene (seviye çubuğu çalışır) */
  async preview() {
    await this.prepareLocal();
    this.startLevels();
  }

  /** Lobiden çıkarken: odada değilsek aygıtları bırak */
  stopPreview() {
    if (get().room || get().joining) return;
    this.releaseLocal();
    if (this.levelTimer) clearInterval(this.levelTimer);
    this.levelTimer = null;
    for (const a of this.analysers.values()) a.src.disconnect();
    this.analysers.clear();
    useLevels.setState({ levels: {} });
  }

  /* ───────── Yerel medya ───────── */

  streamIds() {
    return { mic: this.micBox.id, cam: this.camBox.id, screen: this.screenBox.id };
  }

  async prepareLocal() {
    this.ensureCtx();
    const s = get();
    if (!this.micTrack) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            deviceId: s.deviceIds.mic ? { exact: s.deviceIds.mic } : undefined,
          },
        });
        this.setMicTrack(stream.getAudioTracks()[0]);
      } catch {
        set({ micOn: false });
        toast("Mikrofona erişilemedi — dinleyici olarak katılıyorsun");
      }
    }
    if (s.camOn && !this.camTrack) await this.setCam(true);
    void this.refreshDevices();
  }

  private setMicTrack(track: MediaStreamTrack) {
    if (this.micTrack) {
      this.micBox.removeTrack(this.micTrack);
      this.micTrack.stop();
    }
    this.micTrack = track;
    this.micBox.addTrack(track);
    track.enabled = get().micOn;
    set({ localMic: new MediaStream([track]) });
    this.analyse(get().sid, new MediaStream([track]));
    for (const p of this.peers.values()) {
      if (p.senders.mic) void p.senders.mic.replaceTrack(track);
      else p.senders.mic = p.pc.addTrack(track, this.micBox);
    }
  }

  releaseLocal() {
    for (const t of [this.micTrack, this.camTrack, this.screenTrack]) t?.stop();
    for (const box of [this.micBox, this.camBox, this.screenBox]) for (const t of box.getTracks()) box.removeTrack(t);
    this.micTrack = this.camTrack = this.screenTrack = null;
    set({ localMic: null, localCam: null, localScreen: null, sharing: false });
  }

  ensureCtx() {
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  setMic(on: boolean, forced = false) {
    if (on && !this.micTrack) {
      void this.prepareLocal().then(() => this.setMic(true));
      return;
    }
    if (this.micTrack) this.micTrack.enabled = on;
    set({ micOn: on });
    if (get().room && !forced) void this.post({ type: "state", muted: !on });
  }

  async setCam(on: boolean) {
    const s = get();
    if (on) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 360 },
            frameRate: { ideal: 24 },
            deviceId: s.deviceIds.cam ? { exact: s.deviceIds.cam } : undefined,
          },
        });
        const track = stream.getVideoTracks()[0];
        if (this.camTrack) {
          this.camBox.removeTrack(this.camTrack);
          this.camTrack.stop();
        }
        this.camTrack = track;
        this.camBox.addTrack(track);
        for (const p of this.peers.values()) {
          if (p.senders.cam) void p.senders.cam.replaceTrack(track);
          else p.senders.cam = p.pc.addTrack(track, this.camBox);
        }
        set({ camOn: true, localCam: new MediaStream([track]) });
      } catch {
        toast("Kameraya erişilemedi");
        set({ camOn: false });
        return;
      }
    } else {
      for (const p of this.peers.values()) void p.senders.cam?.replaceTrack(null);
      if (this.camTrack) {
        this.camBox.removeTrack(this.camTrack);
        this.camTrack.stop();
      }
      this.camTrack = null;
      set({ camOn: false, localCam: null });
    }
    if (get().room) void this.post({ type: "state", camera: on });
  }

  async startShare() {
    const s = get();
    if (!s.room) return;
    if (!s.room.allowShare && s.room.hostSid !== s.sid) {
      toast("Yönetici ekran paylaşımını kapattı");
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      toast("Bu cihaz ekran paylaşımını desteklemiyor");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15 } },
        audio: false,
      });
      const track = stream.getVideoTracks()[0];
      track.contentHint = "detail";
      track.onended = () => void this.stopShare();
      this.screenTrack = track;
      this.screenBox.addTrack(track);
      for (const p of this.peers.values()) {
        if (p.senders.screen) void p.senders.screen.replaceTrack(track);
        else p.senders.screen = p.pc.addTrack(track, this.screenBox);
      }
      set({ sharing: true, localScreen: new MediaStream([track]), strokes: [] });
      const res = await this.post({ type: "state", sharing: true });
      if (!res.ok) {
        toast(res.error ?? "Paylaşım başlatılamadı");
        await this.stopShare(true);
      }
    } catch {
      // Kullanıcı vazgeçti
    }
  }

  async stopShare(silent = false) {
    for (const p of this.peers.values()) void p.senders.screen?.replaceTrack(null);
    if (this.screenTrack) {
      this.screenTrack.onended = null;
      this.screenBox.removeTrack(this.screenTrack);
      this.screenTrack.stop();
    }
    this.screenTrack = null;
    set({ sharing: false, localScreen: null });
    if (get().room && !silent) await this.post({ type: "state", sharing: false });
    else if (get().room) void this.post({ type: "state", sharing: false });
  }

  setHand(on: boolean) {
    set({ hand: on });
    void this.post({ type: "state", hand: on });
  }

  async refreshDevices() {
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      set({
        devices: {
          mics: list.filter((d) => d.kind === "audioinput"),
          cams: list.filter((d) => d.kind === "videoinput"),
          speakers: list.filter((d) => d.kind === "audiooutput"),
        },
      });
    } catch {}
  }

  async selectDevice(kind: "mic" | "cam" | "speaker", deviceId: string) {
    set((s) => ({ deviceIds: { ...s.deviceIds, [kind]: deviceId } }));
    if (kind === "mic" && this.micTrack) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: { exact: deviceId },
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        this.setMicTrack(stream.getAudioTracks()[0]);
      } catch {
        toast("Mikrofon değiştirilemedi");
      }
    }
    if (kind === "cam" && this.camTrack) await this.setCam(true);
    if (kind === "speaker") {
      for (const p of this.peers.values()) {
        const el = p.audio as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | undefined;
        void el?.setSinkId?.(deviceId).catch(() => {});
      }
    }
  }

  /* ───────── Eşler (WebRTC) ───────── */

  ensurePeer(sid: string): Peer {
    const existing = this.peers.get(sid);
    if (existing) return existing;
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const peer: Peer = {
      sid,
      pc,
      polite: get().sid > sid,
      makingOffer: false,
      ignoreOffer: false,
      queue: Promise.resolve(),
      senders: {},
    };
    this.peers.set(sid, peer);

    pc.onnegotiationneeded = async () => {
      try {
        peer.makingOffer = true;
        await pc.setLocalDescription();
        void this.post({ type: "signal", to: sid, data: { sdp: pc.localDescription!.toJSON() } });
      } catch (err) {
        console.warn("Teklif oluşturulamadı", err);
      } finally {
        peer.makingOffer = false;
      }
    };
    pc.onicecandidate = ({ candidate }) => {
      void this.post({ type: "signal", to: sid, data: { candidate: candidate ? candidate.toJSON() : null } });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") pc.restartIce();
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0] ?? new MediaStream([e.track]);
      set((s) => ({ remote: { ...s.remote, [sid]: { ...s.remote[sid], [stream.id]: stream } } }));
      if (e.track.kind === "audio") this.attachAudio(peer, stream);
      // Parça sessizden çıkınca (replaceTrack) arayüzü tazele
      e.track.onunmute = () => set((s) => ({ remote: { ...s.remote, [sid]: { ...s.remote[sid] } } }));
    };

    // Yerel izleri ekle (müzakereyi başlatır)
    if (this.micTrack) peer.senders.mic = pc.addTrack(this.micTrack, this.micBox);
    if (this.camTrack) peer.senders.cam = pc.addTrack(this.camTrack, this.camBox);
    if (this.screenTrack) peer.senders.screen = pc.addTrack(this.screenTrack, this.screenBox);
    if (!this.micTrack && !this.camTrack && !this.screenTrack) {
      // Medyası olmayan dinleyici de alabilmeli
      pc.addTransceiver("audio", { direction: "recvonly" });
    }
    return peer;
  }

  private attachAudio(peer: Peer, stream: MediaStream) {
    if (!peer.audio) {
      const el = document.createElement("audio");
      el.autoplay = true;
      el.dataset.meetPeer = peer.sid;
      el.style.display = "none";
      document.body.appendChild(el);
      peer.audio = el;
      const speaker = get().deviceIds.speaker;
      const sinkable = el as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
      if (speaker) void sinkable.setSinkId?.(speaker).catch(() => {});
    }
    peer.audio.srcObject = stream;
    void peer.audio.play().catch(() => {});
    this.analyse(peer.sid, stream);
  }

  onSignal(from: string, data: SignalData) {
    const peer = this.ensurePeer(from);
    peer.queue = peer.queue.then(async () => {
      const pc = peer.pc;
      try {
        if (data.sdp) {
          const offerCollision = data.sdp.type === "offer" && (peer.makingOffer || pc.signalingState !== "stable");
          peer.ignoreOffer = !peer.polite && offerCollision;
          if (peer.ignoreOffer) return;
          await pc.setRemoteDescription(data.sdp as RTCSessionDescriptionInit);
          if (data.sdp.type === "offer") {
            await pc.setLocalDescription();
            void this.post({ type: "signal", to: from, data: { sdp: pc.localDescription!.toJSON() } });
          }
        } else if (data.candidate !== undefined) {
          try {
            await pc.addIceCandidate(data.candidate ?? undefined);
          } catch (err) {
            if (!peer.ignoreOffer) throw err;
          }
        }
      } catch (err) {
        console.warn("Sinyal işlenemedi", err);
      }
    });
  }

  closePeer(sid: string) {
    const p = this.peers.get(sid);
    if (!p) return;
    p.pc.ontrack = p.pc.onicecandidate = p.pc.onnegotiationneeded = p.pc.onconnectionstatechange = null;
    p.pc.close();
    if (p.audio) {
      p.audio.srcObject = null;
      p.audio.remove();
    }
    const a = this.analysers.get(sid);
    a?.src.disconnect();
    this.analysers.delete(sid);
    this.peers.delete(sid);
    set((s) => {
      const remote = { ...s.remote };
      delete remote[sid];
      const stats = { ...s.stats };
      delete stats[sid];
      return { remote, stats };
    });
  }

  /* ───────── Ses seviyesi ───────── */

  analyse(sid: string, stream: MediaStream) {
    if (!stream.getAudioTracks().length) return;
    const ctx = this.ensureCtx();
    this.analysers.get(sid)?.src.disconnect();
    try {
      const src = ctx.createMediaStreamSource(stream);
      const node = ctx.createAnalyser();
      node.fftSize = 512;
      node.smoothingTimeConstant = 0.6;
      src.connect(node);
      this.analysers.set(sid, { src, node, buf: new Uint8Array(new ArrayBuffer(node.fftSize)) });
      if (this.recDest) src.connect(this.recDest);
    } catch {}
  }

  startLevels() {
    if (this.levelTimer) clearInterval(this.levelTimer);
    this.levelTimer = setInterval(() => {
      const levels: Record<string, number> = {};
      for (const [sid, a] of this.analysers) {
        a.node.getByteTimeDomainData(a.buf);
        let sum = 0;
        for (let i = 0; i < a.buf.length; i++) {
          const v = (a.buf[i] - 128) / 128;
          sum += v * v;
        }
        levels[sid] = Math.min(1, Math.sqrt(sum / a.buf.length) * 5);
      }
      const s = get();
      if (!s.micOn) levels[s.sid] = 0;
      if (this.demo) Object.assign(levels, this.demo.levels());
      // Sessizken boş yere yeniden çizme
      const prev = useLevels.getState().levels;
      const changed =
        Object.keys(levels).some((k) => Math.abs((prev[k] ?? 0) - levels[k]) > 0.03) ||
        Object.keys(prev).length !== Object.keys(levels).length;
      if (changed) useLevels.setState({ levels });
    }, 90);
  }

  /* ───────── Bağlantı kalitesi ───────── */

  startStats() {
    if (this.statsTimer) clearInterval(this.statsTimer);
    this.statsTimer = setInterval(async () => {
      const stats: Record<string, PeerStats> = {};
      for (const [sid, p] of this.peers) {
        try {
          const report = await p.pc.getStats();
          let rtt: number | undefined;
          let lost = 0;
          let received = 0;
          let bytes = 0;
          report.forEach((r) => {
            if (r.type === "candidate-pair" && r.nominated && r.currentRoundTripTime !== undefined)
              rtt = r.currentRoundTripTime;
            if (r.type === "inbound-rtp") {
              lost += r.packetsLost ?? 0;
              received += r.packetsReceived ?? 0;
              bytes += r.bytesReceived ?? 0;
            }
          });
          const loss = received + lost > 0 ? (lost / (received + lost)) * 100 : 0;
          const connected = p.pc.connectionState === "connected";
          const quality: Quality = !connected
            ? "unknown"
            : (rtt ?? 0) < 0.2 && loss < 2
              ? "good"
              : (rtt ?? 0) < 0.45 && loss < 8
                ? "fair"
                : "poor";
          stats[sid] = { rtt, loss, bytes, quality };
        } catch {}
      }
      const order: Quality[] = ["poor", "fair", "good", "unknown"];
      const values = Object.values(stats).map((x) => x.quality);
      const quality = values.length ? (order.find((q) => values.includes(q)) ?? "unknown") : "good";
      set({ stats, quality });
    }, 2500);
  }

  /* ───────── Tepki, sohbet, işaretleme ───────── */

  pushReaction(sid: string, emoji: string) {
    this.counters.reactions++;
    const id = ++reactionSeq;
    const x = 8 + Math.random() * 84;
    set((s) => ({ reactions: [...s.reactions, { id, sid, emoji, x }].slice(-30) }));
    setTimeout(() => set((s) => ({ reactions: s.reactions.filter((r) => r.id !== id) })), 4200);
  }

  react(emoji: string) {
    void this.post({ type: "react", emoji });
  }

  sendChat(text: string) {
    void this.post({ type: "chat", text });
  }

  private lastMove = 0;
  pointer(msg: PointerMsg) {
    const s = get();
    if (msg.kind === "move") {
      const now = performance.now();
      if (now - this.lastMove < 40) return;
      this.lastMove = now;
      set({ pointers: { ...s.pointers, [s.sid]: { x: msg.x, y: msg.y, at: Date.now() } } });
    }
    if (msg.kind === "stroke") this.applyStroke(s.sid, msg);
    if (msg.kind === "clear") set({ strokes: [] });
    void this.post({ type: "pointer", msg });
  }

  onPointer(from: string, msg: PointerMsg) {
    if (msg.kind === "move")
      set((s) => ({ pointers: { ...s.pointers, [from]: { x: msg.x, y: msg.y, at: Date.now() } } }));
    if (msg.kind === "stroke") this.applyStroke(from, msg);
    if (msg.kind === "clear") set({ strokes: [] });
  }

  private applyStroke(sid: string, msg: Extract<PointerMsg, { kind: "stroke" }>) {
    set((s) => {
      const i = s.strokes.findIndex((x) => x.id === msg.id);
      if (i === -1) return { strokes: [...s.strokes, { id: msg.id, sid, color: msg.color, pts: msg.pts }].slice(-80) };
      const strokes = s.strokes.slice();
      strokes[i] = { ...strokes[i], pts: [...strokes[i].pts, ...msg.pts] };
      return { strokes };
    });
  }

  myColor() {
    return colorFor(get().me?.userId ?? "");
  }

  invite(userIds: string[]) {
    return this.post({ type: "invite", userIds });
  }

  decline(roomId: string, missed = false) {
    set({ incoming: null });
    void this.post({ type: "decline", roomId, missed });
  }

  host(action: Extract<ClientMessage, { type: "host" }>["action"], target?: string) {
    return this.post({ type: "host", action, target });
  }

  /* ───────── Kayıt (yalnızca yönetici) ───────── */

  async startRecording() {
    const s = get();
    if (!s.room || s.room.hostSid !== s.sid || this.recorder) return;
    const ctx = this.ensureCtx();
    const dest = ctx.createMediaStreamDestination();
    this.recDest = dest;
    for (const a of this.analysers.values()) a.src.connect(dest);
    // Görüntü: paylaşılan ekran varsa o
    let video: MediaStreamTrack | undefined = this.screenTrack ?? undefined;
    if (!video) {
      const sharer = s.room.participants.find((p) => p.sharing && p.sid !== s.sid);
      const stream = sharer?.streams.screen ? s.remote[sharer.sid]?.[sharer.streams.screen] : undefined;
      video = stream?.getVideoTracks()[0];
    }
    const out = new MediaStream([...(video ? [video] : []), ...dest.stream.getAudioTracks()]);
    const types = video
      ? ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
      : ["audio/webm;codecs=opus", "audio/webm"];
    const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
    try {
      const rec = new MediaRecorder(out, mimeType ? { mimeType } : undefined);
      this.recChunks = [];
      rec.ondataavailable = (e) => e.data.size && this.recChunks.push(e.data);
      rec.start(1000);
      this.recorder = rec;
      set({ recording: true });
      await this.post({ type: "host", action: "recordStart" });
    } catch {
      toast("Kayıt bu tarayıcıda başlatılamadı");
      this.recDest = null;
    }
  }

  stopRecording(notify = true) {
    const rec = this.recorder;
    if (!rec) return;
    const title = get().room?.title ?? "toplanti";
    rec.onstop = () => {
      const blob = new Blob(this.recChunks, { type: rec.mimeType || "video/webm" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
      a.download = `Gunce-${title.replace(/[^\p{L}\p{N}]+/gu, "-")}-${stamp}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      toast("Kayıt indirildi", "success");
    };
    try {
      rec.stop();
    } catch {}
    for (const a of this.analysers.values()) {
      try {
        if (this.recDest) a.src.disconnect(this.recDest);
      } catch {}
    }
    this.recorder = null;
    this.recDest = null;
    set({ recording: false });
    if (notify) void this.post({ type: "host", action: "recordStop" });
  }

  /* ───────── Gösterim modu yardımcıları ───────── */

  demoRoom(room: RoomSnapshot) {
    this.applyRoom(room);
  }

  demoStream(sid: string, stream: MediaStream) {
    set((s) => ({ remote: { ...s.remote, [sid]: { ...s.remote[sid], [stream.id]: stream } } }));
  }

  participant(sid: string): Participant | undefined {
    return get().room?.participants.find((p) => p.sid === sid);
  }
}

let engine: MeetEngine | null = null;
function box(): MediaStream {
  return typeof MediaStream === "undefined" ? (null as unknown as MediaStream) : new MediaStream();
}

export function getEngine() {
  // Sunucuda her çizime ayrı, paylaşılmayan bir örnek
  if (typeof window === "undefined") return new MeetEngine();
  if (!engine) {
    engine = new MeetEngine();
    if (process.env.NODE_ENV !== "production") (window as unknown as { __gunceMeet: MeetEngine }).__gunceMeet = engine;
  }
  return engine;
}
export type { MeetEngine };
