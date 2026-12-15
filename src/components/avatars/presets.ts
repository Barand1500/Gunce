/**
 * Günce hazır avatarları — 15 insan + 5 yazılımcı + 5 resmî kıyafetli + 5 hayvan karakter.
 * Renkler token dosyasından gelir (--av-*, --chart-*, --sunset-*); burada yalnızca
 * hangi parçanın hangi token'ı kullandığı tanımlanır.
 */

export type HairStyle =
  | "short"
  | "side"
  | "spiky"
  | "curly"
  | "afro"
  | "long"
  | "bob"
  | "bun"
  | "ponytail"
  | "buzz"
  | "bald"
  | "hijab"
  | "beanie"
  | "cap"
  | "quiff"
  | "undercut"
  | "manbun"
  | "messy";

export type Extra =
  | "glasses-round"
  | "glasses-square"
  | "beard"
  | "mustache"
  | "headphones"
  | "freckles"
  | "blush"
  | "earring"
  | "stubble"
  | "earbuds"
  | "headphones-neck";

/** Gündelik kıyafet: kapüşonlu, balıkçı yaka, oduncu gömleği, kod tişörtü */
export type Outfit = "hoodie" | "turtleneck" | "flannel" | "code-tee";

type BaseSpec = {
  id: string;
  /** Sevimli Türkçe ad — seçicide gösterilir */
  name: string;
  bg: 1 | 2 | 3 | 4 | 5 | 6;
};

export type AnimalKind = "tilki" | "kedi" | "ayi" | "baykus" | "panda";

export type AnimalSpec = BaseSpec & {
  kind: "animal";
  animal: AnimalKind;
  /** Boyundaki aksesuar rengi (atkı, tasma, papyon) */
  accent: string;
};

export type HumanSpec = BaseSpec & {
  kind?: "human";
  skin: 1 | 2 | 3 | 4;
  hair: 1 | 2 | 3 | 4 | 5 | 6;
  hairStyle: HairStyle;
  eyes: "dot" | "happy" | "wink" | "sleepy";
  mouth: "smile" | "grin" | "small" | "open";
  extras: Extra[];
  /** Kıyafet rengi (CSS değişkeni) */
  shirt: string;
  /** Şapka / başörtüsü rengi */
  hat?: string;
  /** Resmî kıyafet: ceket (shirt rengi) + gömlek ve boyun aksesuarı */
  formal?: { neck: "tie" | "bow" | "open" | "pearl"; color?: string };
  outfit?: Outfit;
};

export type AvatarSpec = HumanSpec | AnimalSpec;

export const HUMAN_AVATARS: HumanSpec[] = [
  { id: "kahve", name: "Kahve", bg: 4, skin: 2, hair: 5, hairStyle: "side", eyes: "dot", mouth: "smile", extras: ["beard", "glasses-square"], shirt: "var(--sunset-4)" },
  { id: "zeytin", name: "Zeytin", bg: 2, skin: 2, hair: 1, hairStyle: "short", eyes: "dot", mouth: "smile", extras: ["glasses-round"], shirt: "var(--chart-4)" },
  { id: "simit", name: "Simit", bg: 1, skin: 2, hair: 2, hairStyle: "cap", eyes: "happy", mouth: "grin", extras: ["blush"], shirt: "var(--chart-3)", hat: "var(--chart-1)" },
  { id: "nar", name: "Nar", bg: 6, skin: 1, hair: 3, hairStyle: "long", eyes: "dot", mouth: "smile", extras: ["blush", "earring"], shirt: "var(--chart-1)" },
  { id: "findik", name: "Fındık", bg: 3, skin: 3, hair: 2, hairStyle: "curly", eyes: "wink", mouth: "grin", extras: ["headphones"], shirt: "var(--sunset-3)" },
  { id: "lokum", name: "Lokum", bg: 5, skin: 1, hair: 1, hairStyle: "bun", eyes: "dot", mouth: "small", extras: ["glasses-round", "blush"], shirt: "var(--chart-5)" },
  { id: "badem", name: "Badem", bg: 4, skin: 2, hair: 1, hairStyle: "spiky", eyes: "dot", mouth: "smile", extras: ["headphones"], shirt: "var(--chart-3)" },
  { id: "pamuk", name: "Pamuk", bg: 2, skin: 1, hair: 4, hairStyle: "ponytail", eyes: "happy", mouth: "smile", extras: ["freckles", "blush"], shirt: "var(--chart-1)" },
  { id: "bal", name: "Bal", bg: 4, skin: 2, hair: 1, hairStyle: "hijab", eyes: "dot", mouth: "smile", extras: ["blush"], shirt: "var(--chart-3)", hat: "var(--chart-5)" },
  { id: "tarcin", name: "Tarçın", bg: 1, skin: 4, hair: 1, hairStyle: "afro", eyes: "happy", mouth: "grin", extras: [], shirt: "var(--chart-4)" },
  { id: "karamel", name: "Karamel", bg: 6, skin: 3, hair: 2, hairStyle: "bob", eyes: "dot", mouth: "smile", extras: ["glasses-square"], shirt: "var(--chart-3)" },
  { id: "limon", name: "Limon", bg: 3, skin: 1, hair: 3, hairStyle: "beanie", eyes: "dot", mouth: "grin", extras: ["freckles"], shirt: "var(--sunset-3)", hat: "var(--chart-1)" },
  { id: "cay", name: "Çay", bg: 1, skin: 3, hair: 1, hairStyle: "buzz", eyes: "dot", mouth: "smile", extras: ["mustache"], shirt: "var(--chart-1)" },
  { id: "incir", name: "İncir", bg: 5, skin: 2, hair: 6, hairStyle: "long", eyes: "wink", mouth: "grin", extras: ["headphones", "blush"], shirt: "var(--sunset-3)" },
  { id: "kayisi", name: "Kayısı", bg: 2, skin: 4, hair: 2, hairStyle: "bald", eyes: "sleepy", mouth: "smile", extras: ["beard", "glasses-round"], shirt: "var(--chart-5)" },
];

/** Yazılımcılar: sunucu, ön yüz, tasarım, mobil, altyapı */
export const DEV_AVATARS: HumanSpec[] = [
  { id: "sunucu", name: "Sunucu", bg: 3, skin: 1, hair: 2, hairStyle: "messy", eyes: "dot", mouth: "small", extras: ["stubble", "headphones-neck"], shirt: "var(--av-suit-2)", outfit: "hoodie" },
  { id: "piksel", name: "Piksel", bg: 4, skin: 1, hair: 4, hairStyle: "beanie", eyes: "dot", mouth: "grin", extras: ["glasses-round"], shirt: "var(--chart-4)", hat: "var(--sunset-4)", outfit: "code-tee" },
  { id: "kontur", name: "Kontur", bg: 6, skin: 2, hair: 1, hairStyle: "quiff", eyes: "dot", mouth: "smile", extras: ["stubble"], shirt: "var(--av-hair-1)", outfit: "turtleneck" },
  { id: "commit", name: "Commit", bg: 2, skin: 1, hair: 3, hairStyle: "undercut", eyes: "happy", mouth: "grin", extras: ["earbuds", "freckles"], shirt: "var(--chart-3)", outfit: "code-tee" },
  { id: "kok", name: "Kök", bg: 5, skin: 2, hair: 2, hairStyle: "manbun", eyes: "dot", mouth: "smile", extras: ["beard", "glasses-square"], shirt: "var(--chart-1)", outfit: "flannel" },
];

export const FORMAL_AVATARS: HumanSpec[] = [
  { id: "lacivert", name: "Lacivert", bg: 3, skin: 2, hair: 5, hairStyle: "side", eyes: "dot", mouth: "smile", extras: ["glasses-square"], shirt: "var(--av-suit-1)", formal: { neck: "tie", color: "var(--chart-1)" } },
  { id: "papyon", name: "Papyon", bg: 6, skin: 3, hair: 1, hairStyle: "short", eyes: "happy", mouth: "grin", extras: ["mustache"], shirt: "var(--av-suit-2)", formal: { neck: "bow", color: "var(--av-suit-4)" } },
  { id: "ceket", name: "Ceket", bg: 2, skin: 1, hair: 2, hairStyle: "bob", eyes: "dot", mouth: "smile", extras: ["earring"], shirt: "var(--av-suit-3)", formal: { neck: "pearl" } },
  { id: "toplanti", name: "Toplantı", bg: 5, skin: 2, hair: 1, hairStyle: "hijab", eyes: "dot", mouth: "smile", extras: ["glasses-round"], shirt: "var(--av-suit-1)", hat: "var(--chart-2)", formal: { neck: "open" } },
  { id: "mudur", name: "Müdür", bg: 4, skin: 4, hair: 1, hairStyle: "bald", eyes: "dot", mouth: "smile", extras: ["beard"], shirt: "var(--av-suit-4)", formal: { neck: "tie", color: "var(--chart-2)" } },
];

export const ANIMAL_AVATARS: AnimalSpec[] = [
  { id: "tilki", name: "Tilki", kind: "animal", animal: "tilki", bg: 4, accent: "var(--chart-3)" },
  { id: "tekir", name: "Tekir", kind: "animal", animal: "kedi", bg: 6, accent: "var(--sunset-3)" },
  { id: "ayicik", name: "Ayıcık", kind: "animal", animal: "ayi", bg: 3, accent: "var(--chart-1)" },
  { id: "baykus", name: "Baykuş", kind: "animal", animal: "baykus", bg: 2, accent: "var(--chart-5)" },
  { id: "panda", name: "Panda", kind: "animal", animal: "panda", bg: 5, accent: "var(--chart-4)" },
];

export const AVATARS: AvatarSpec[] = [...HUMAN_AVATARS, ...DEV_AVATARS, ...FORMAL_AVATARS, ...ANIMAL_AVATARS];

export const avatarById = (id?: string) => AVATARS.find((a) => a.id === id);
