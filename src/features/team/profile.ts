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
};

export type ProfilePrefs = {
  /** "Hakkımda": tek satırlık kısa tanıtım */
  bio: string;
  show: ProfileShow;
};

export const BIO_MAX = 120;

/** Varsayılan: mahremiyet dostu ama boş değil — iz ve telefon kapalı, projeler ve teşekkürler açık */
export const DEFAULT_PREFS: ProfilePrefs = {
  bio: "",
  show: { iz: false, projects: true, thanks: true, phone: false },
};

export const SHOW_KEYS = ["iz", "projects", "thanks", "phone"] as const satisfies readonly (keyof ProfileShow)[];

/** Ayar listesinde her satırın başlığı ve tek satırlık açıklaması */
export const SHOW_LABEL: Record<keyof ProfileShow, { title: string; line: string }> = {
  iz: { title: "Günce izi", line: "İz haritan, bu ayki izin ve serin" },
  projects: { title: "Projelerin", line: "Birlikte çalıştığınız projeler" },
  thanks: { title: "Teşekkürler", line: "Sana yazılan teşekkür notları" },
  phone: { title: "Telefonun", line: "Profilinde arama düğmesi çıkar" },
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

/** Bakana göre görünür alanlar: tam görenlerde hepsi açık */
export function visibleShow(full: boolean, prefs: ProfilePrefs): ProfileShow {
  return full ? { iz: true, projects: true, thanks: true, phone: true } : prefs.show;
}

export function normalizePrefs(p: Partial<ProfilePrefs> | undefined): ProfilePrefs {
  return {
    bio: (p?.bio ?? "").slice(0, BIO_MAX),
    show: { ...DEFAULT_PREFS.show, ...p?.show },
  };
}
