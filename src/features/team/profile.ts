import { foldTr } from "@/features/handbook/types";
import type { Role } from "@/server/types";

/**
 * Profil vitrini — kişi ekip arkadaşlarına profilinde neyi göstereceğini kendisi seçer (Instagram'daki gibi).
 *
 * Yalnızca ARKADAŞLAR ARASI bir gizlilik: kişinin kendisi, patron ve şube müdürü (kendi şubesi için)
 * her zaman tam profili görür. Kural sunucuda uygulanır (bkz. server/repo.ts getTeam/getMember):
 * paylaşılmayan bilgi çalışanın tarayıcısına hiç gönderilmez.
 */

export type ProfileShow = {
  /** Günce izi: iz haritası, bu ay / seri sayıları */
  iz: boolean;
  /** Ortak projeler */
  projects: boolean;
  /** Teşekkür notları */
  thanks: boolean;
  /** Telefon numarası (Hesabım'daki) */
  phone: boolean;
  /** Doğum günü (yalnızca gün + ay) kutlansın mı — kişisel: patron ve müdür de yalnızca açıksa görür */
  birthday: boolean;
  /** Günce'deki iş yıldönümü kutlansın mı */
  anniversary: boolean;
};

export type ProfilePrefs = {
  /** "Hakkımda": tek satırlık kısa tanıtım */
  bio: string;
  /** "Bana sorabilirsin": uzmanlık etiketleri (en fazla TAG_MAX) — herkese açık, Ekip aramasına girer */
  tags: string[];
  /** Doğum günü "AA-GG" (yıl ASLA tutulmaz); boşsa yok */
  birthday: string;
  show: ProfileShow;
};

export const BIO_MAX = 120;
export const TAG_MAX = 5;
export const TAG_LEN = 24;

/** Varsayılan: mahremiyet dostu ama boş değil — iz ve telefon kapalı, projeler ve teşekkürler açık */
export const DEFAULT_PREFS: ProfilePrefs = {
  bio: "",
  tags: [],
  birthday: "",
  show: { iz: false, projects: true, thanks: true, phone: false, birthday: false, anniversary: false },
};

export const SHOW_KEYS = ["iz", "projects", "thanks", "phone"] as const satisfies readonly (keyof ProfileShow)[];

/** Ayar listesinde her satırın başlığı ve tek satırlık açıklaması */
export const SHOW_LABEL: Record<keyof ProfileShow, { title: string; line: string }> = {
  iz: { title: "Günce izi", line: "İz haritan, bu ayki izin ve serin" },
  projects: { title: "Projelerin", line: "Birlikte çalıştığınız projeler" },
  thanks: { title: "Teşekkürler", line: "Sana yazılan teşekkür notları" },
  phone: { title: "Telefonun", line: "Profilinde arama düğmesi çıkar" },
  birthday: { title: "Doğum günüm", line: "O gün ekip seni kutlar · yılın hiç görünmez" },
  anniversary: { title: "Günce yıldönümüm", line: "Ekibe katıldığın gün her yıl anılır" },
};

type Viewer = { id: string; role: Role; branchId: string };
type Target = { id: string; branchId: string };

/** Tam profil kimde: kişinin kendisi, patron, kendi şubesindeki kişi için şube müdürü */
export function seesFull(viewer: Viewer, target: Target) {
  return (
    viewer.id === target.id ||
    viewer.role === "OWNER" ||
    (viewer.role === "MANAGER" && !!viewer.branchId && viewer.branchId === target.branchId)
  );
}

/**
 * Bakana göre görünür alanlar: tam görenlerde iş bilgisi (iz, projeler, teşekkür, telefon) hep açık.
 * Doğum günü ve yıldönümü kişisel: tam görenler için de yalnızca kişi açtıysa.
 */
export function visibleShow(full: boolean, prefs: ProfilePrefs): ProfileShow {
  return full ? { ...prefs.show, iz: true, projects: true, thanks: true, phone: true } : prefs.show;
}

/** "AA-GG" geçerli bir gün mü (29 Şubat dahil) */
export function isMonthDay(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{2}-\d{2}$/.test(v)) return false;
  const [m, d] = v.split("-").map(Number);
  return m >= 1 && m <= 12 && d >= 1 && d <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

/** Etiketleri temizle: boşlukları topla, kısalt, büyük/küçük ve Türkçe harf farkı gözetmeden tekilleştir */
export function cleanTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const t of raw) {
    if (typeof t !== "string") continue;
    const v = t.replace(/\s+/g, " ").trim().slice(0, TAG_LEN).trim();
    const k = foldTr(v);
    if (!v || seen.has(k)) continue;
    seen.add(k);
    out.push(v);
    if (out.length >= TAG_MAX) break;
  }
  return out;
}

export function normalizePrefs(p: Partial<ProfilePrefs> | undefined): ProfilePrefs {
  return {
    bio: (p?.bio ?? "").slice(0, BIO_MAX),
    tags: cleanTags(p?.tags),
    birthday: isMonthDay(p?.birthday) ? p.birthday : "",
    show: { ...DEFAULT_PREFS.show, ...p?.show },
  };
}

/* ─── Kutlamalar ─────────────────────────────────────────── */

export type Celebration = {
  kind: "birthday" | "anniversary";
  /** 0: bugün · 1: yarın … */
  inDays: number;
  /** Yıldönümünde kaçıncı yıl */
  years?: number;
};

const DAY = 86_400_000;

/**
 * Yaklaşan kutlamalar (bugün dahil `within` gün). Yalnızca kişinin açtıkları; doğum günü yılsız.
 * Tarih hesabı sunucunun yerel gününe göre yapılır (sayfa ile aynı "bugün").
 */
export function celebrationsOf(
  p: { birthday: string; joinedAt?: string | null; show: Pick<ProfileShow, "birthday" | "anniversary"> },
  nowIso: string,
  within = 7,
): Celebration[] {
  const now = new Date(nowIso);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const next = (m: number, d: number) => {
    let c = new Date(today.getFullYear(), m - 1, d);
    if (c < today) c = new Date(today.getFullYear() + 1, m - 1, d);
    return c;
  };
  const out: Celebration[] = [];
  if (p.show.birthday && isMonthDay(p.birthday)) {
    const [m, d] = p.birthday.split("-").map(Number);
    const inDays = Math.round((next(m, d).getTime() - today.getTime()) / DAY);
    if (inDays <= within) out.push({ kind: "birthday", inDays });
  }
  if (p.show.anniversary && p.joinedAt) {
    const j = new Date(p.joinedAt);
    if (!Number.isNaN(j.getTime())) {
      const c = next(j.getMonth() + 1, j.getDate());
      const years = c.getFullYear() - j.getFullYear();
      const inDays = Math.round((c.getTime() - today.getTime()) / DAY);
      if (years >= 1 && inDays <= within) out.push({ kind: "anniversary", inDays, years });
    }
  }
  return out.sort((a, b) => a.inDays - b.inDays);
}

