import { z } from "zod";

/**
 * Toplantı odası protokolü — istemci (tarayıcı) ile sinyal sunucusu arasındaki mesajlar.
 *
 * Medya (ses, kamera, ekran) sunucudan GEÇMEZ: tarayıcılar WebRTC ile birbirine doğrudan bağlanır.
 * Sunucu yalnızca "tanıştırır" (SDP/ICE aktarımı), oda durumunu tutar ve yönetici kurallarını uygular.
 *
 * Kimlik: `sid` = tarayıcı sekmesinin oturum kimliği (aynı kişi iki sekmede iki ayrı katılımcıdır),
 * `userId` = kişinin kendisi (davetler kişiye gider).
 */

export type StreamIds = { mic?: string; cam?: string; screen?: string };

export type Participant = {
  sid: string;
  userId: string;
  name: string;
  joinedAt: number;
  muted: boolean;
  camera: boolean;
  sharing: boolean;
  hand: boolean;
  streams: StreamIds;
};

export type RoomSnapshot = {
  id: string;
  title: string;
  hostSid: string;
  hostUserId: string;
  createdAt: number;
  locked: boolean;
  /** Yönetici dışındakiler ekran paylaşabilir mi */
  allowShare: boolean;
  recording: boolean;
  /** Sesli görüşme (sohbetten başlatılan "hızlı arama") */
  huddle: boolean;
  participants: Participant[];
};

export type RoomSummary = {
  id: string;
  title: string;
  createdAt: number;
  locked: boolean;
  huddle: boolean;
  hostUserId: string;
  people: { userId: string; name: string }[];
  /** Bu kişi davetli mi (kilitli odaya girebilir) */
  invitedUserIds: string[];
};

export type ChatLine = { id: string; sid: string; userId: string; name: string; text: string; at: number };

export type PointerMsg =
  | { kind: "move"; x: number; y: number }
  | { kind: "stroke"; id: string; color: string; pts: [number, number][] }
  | { kind: "clear" };

export type SignalData = { sdp?: { type: "offer" | "answer" | "pranswer" | "rollback"; sdp?: string }; candidate?: RTCIceCandidateInit | null };

export type ServerEvent =
  | { t: "hello"; sid: string; rooms: RoomSummary[] }
  | { t: "rooms"; rooms: RoomSummary[] }
  | { t: "room"; room: RoomSnapshot }
  | { t: "signal"; from: string; data: SignalData }
  | { t: "react"; from: string; emoji: string }
  | { t: "chat"; line: ChatLine }
  | { t: "pointer"; from: string; msg: PointerMsg }
  | { t: "invite"; roomId: string; title: string; huddle: boolean; from: { userId: string; name: string } }
  | { t: "left"; roomId: string; reason: "ended" | "kicked" | "left" }
  | { t: "notice"; text: string; tone?: "info" | "success" }
  | { t: "force-mute" };

/* ───────── İstemci → sunucu (zod ile doğrulanır) ───────── */

const id = z.string().min(1).max(80);
const coord = z.number().min(-0.1).max(1.1);

export const clientMessage = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("create"),
    title: z.string().trim().min(1).max(80),
    invite: z.array(id).max(50).default([]),
    huddle: z.boolean().default(false),
    streams: z.object({ mic: z.string().optional(), cam: z.string().optional(), screen: z.string().optional() }).default({}),
    camera: z.boolean().default(false),
    muted: z.boolean().default(false),
  }),
  z.object({
    type: z.literal("join"),
    roomId: id,
    streams: z.object({ mic: z.string().optional(), cam: z.string().optional(), screen: z.string().optional() }).default({}),
    camera: z.boolean().default(false),
    muted: z.boolean().default(false),
  }),
  z.object({ type: z.literal("leave") }),
  z.object({
    type: z.literal("signal"),
    to: id,
    data: z.object({
      sdp: z.object({ type: z.enum(["offer", "answer", "pranswer", "rollback"]), sdp: z.string().max(200_000).optional() }).optional(),
      candidate: z
        .object({
          candidate: z.string().max(2000).optional(),
          sdpMid: z.string().nullable().optional(),
          sdpMLineIndex: z.number().nullable().optional(),
          usernameFragment: z.string().nullable().optional(),
        })
        .nullable()
        .optional(),
    }),
  }),
  z.object({
    type: z.literal("state"),
    muted: z.boolean().optional(),
    camera: z.boolean().optional(),
    sharing: z.boolean().optional(),
    hand: z.boolean().optional(),
  }),
  z.object({ type: z.literal("react"), emoji: z.string().min(1).max(16) }),
  z.object({ type: z.literal("chat"), text: z.string().trim().min(1).max(1000) }),
  z.object({
    type: z.literal("pointer"),
    msg: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("move"), x: coord, y: coord }),
      z.object({ kind: z.literal("stroke"), id: id, color: z.string().max(40), pts: z.array(z.tuple([coord, coord])).max(200) }),
      z.object({ kind: z.literal("clear") }),
    ]),
  }),
  z.object({ type: z.literal("invite"), userIds: z.array(id).min(1).max(50) }),
  z.object({ type: z.literal("decline"), roomId: id, missed: z.boolean().default(false) }),
  z.object({
    type: z.literal("host"),
    action: z.enum(["mute", "muteAll", "kick", "lock", "unlock", "end", "transfer", "allowShare", "denyShare", "recordStart", "recordStop"]),
    target: id.optional(),
  }),
]);

export type ClientMessage = z.input<typeof clientMessage>;

/** POST gövdesi: kim gönderiyor + mesaj */
export const envelope = z.object({ sid: id, me: id, name: z.string().max(80), msg: z.unknown() });

/** Kişiye sabit renk (lazer imleci, çizim, kutu ışığı) — token'lardan */
export const PERSON_COLORS = ["var(--chart-1)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--sunset-3)", "var(--chart-2)"];
export function colorFor(userId: string) {
  let h = 0;
  for (const c of userId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PERSON_COLORS[h % PERSON_COLORS.length];
}

export const REACTIONS = ["👍", "❤️", "😂", "🎉", "👏", "🔥", "🤔", "🙌"];
