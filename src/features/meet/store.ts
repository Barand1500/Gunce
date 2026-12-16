"use client";

import { create } from "zustand";
import type { ChatLine, RoomSnapshot, RoomSummary } from "./protocol";

export type Quality = "good" | "fair" | "poor" | "unknown";
export type Reaction = { id: number; sid: string; emoji: string; x: number };
export type Stroke = { id: string; sid: string; color: string; pts: [number, number][] };
export type Pointer = { x: number; y: number; at: number };
export type Invite = { roomId: string; title: string; huddle: boolean; from: { userId: string; name: string }; at: number };
export type Summary = {
  title: string;
  startedAt: number;
  endedAt: number;
  people: { userId: string; name: string }[];
  reason: "left" | "ended" | "kicked";
  messages: number;
  reactions: number;
  /** Toplantı sohbetinin son satırları (karar mühürlerken tek dokunuşla alınır) */
  lines: { name: string; text: string }[];
};
export type PeerStats = { rtt?: number; loss?: number; bytes: number; quality: Quality };
export type Devices = { mics: MediaDeviceInfo[]; cams: MediaDeviceInfo[]; speakers: MediaDeviceInfo[] };

/**
 * Toplantı durumu — kabuk seviyesinde yaşar (sayfa değişince toplantı kopmaz).
 * Medya nesneleri (MediaStream) de burada tutulur; değişikliklerini motor (engine.ts) yazar.
 */
type State = {
  me: { userId: string; name: string } | null;
  sid: string;
  connected: boolean;
  rooms: RoomSummary[];
  room: RoomSnapshot | null;
  demo: boolean;
  joining: boolean;
  joinedAt: number;
  error: string | null;

  micOn: boolean;
  camOn: boolean;
  sharing: boolean;
  hand: boolean;
  localMic: MediaStream | null;
  localCam: MediaStream | null;
  localScreen: MediaStream | null;
  /** sid → (stream id → MediaStream) */
  remote: Record<string, Record<string, MediaStream>>;
  stats: Record<string, PeerStats>;
  quality: Quality;
  devices: Devices;
  deviceIds: { mic?: string; cam?: string; speaker?: string };

  reactions: Reaction[];
  chat: ChatLine[];
  chatUnread: number;
  panel: "people" | "chat" | null;
  pointers: Record<string, Pointer>;
  strokes: Stroke[];
  tool: "laser" | "pen";
  incoming: Invite | null;
  summary: Summary | null;
  recording: boolean;
};

export const useMeetStore = create<State>(() => ({
  me: null,
  sid: "",
  connected: false,
  rooms: [],
  room: null,
  demo: false,
  joining: false,
  joinedAt: 0,
  error: null,

  micOn: true,
  camOn: false,
  sharing: false,
  hand: false,
  localMic: null,
  localCam: null,
  localScreen: null,
  remote: {},
  stats: {},
  quality: "unknown",
  devices: { mics: [], cams: [], speakers: [] },
  deviceIds: {},

  reactions: [],
  chat: [],
  chatUnread: 0,
  panel: null,
  pointers: {},
  strokes: [],
  tool: "laser",
  incoming: null,
  summary: null,
  recording: false,
}));

/** Ses seviyeleri ayrı tutulur: saniyede ~10 kez değişir, yalnızca kutular dinler. */
export const useLevels = create<{ levels: Record<string, number> }>(() => ({ levels: {} }));

/** Odadaki benim kaydım */
export function useMe() {
  return useMeetStore((s) => s.room?.participants.find((p) => p.sid === s.sid));
}

export function useIsHost() {
  return useMeetStore((s) => !!s.room && s.room.hostSid === s.sid);
}

/**
 * Oda ekranı kapanırken (çıkış animasyonu) oda bilgisi null olur; son bilinen odayı
 * döndürerek animasyon bitene dek ekranın çökmeden çizilmesini sağlar.
 */
let lastRoom: RoomSnapshot | null = null;
export function useStickyRoom(): RoomSnapshot {
  return useMeetStore((s) => {
    if (s.room) lastRoom = s.room;
    return (s.room ?? lastRoom)!;
  });
}
