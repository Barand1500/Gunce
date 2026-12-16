import "server-only";
import { db, hasDatabase } from "@/server/db";
import { DEFAULT_PREFS, normalizePrefs, type ProfilePrefs } from "./profile";

/*
 * Profil vitrini — sunucu tarafı. Veritabanı varsa profile_setting tablosu; yoksa (demo modu) bellek
 * (globalThis; sunucu yeniden başlayınca örnek tercihlere döner).
 */

const g = globalThis as unknown as { __gunceProfiles?: Map<string, ProfilePrefs> };

/** Örnek veri: birkaç arkadaş izini ve kısa bir tanıtımı paylaşıyor, demo canlı görünsün */
function seed() {
  const P = (bio: string, show: Partial<ProfilePrefs["show"]> = {}): ProfilePrefs => ({
    bio,
    show: { ...DEFAULT_PREFS.show, ...show },
  });
  return new Map<string, ProfilePrefs>([
    ["u-owner", P("Kapadokya'dan Antalya'ya; işi de çayı da demli severim.", { iz: true })],
    ["u-mgr", P("Kod incelemesi ve iyi bir filtre kahvesi. Kapım hep açık.", { iz: true, phone: true })],
    ["u-elif", P("Veritabanları, kediler ve uzun yürüyüşler 🐈", { iz: true })],
    ["u-zeynep", P("Piksellere takıntılıyım; her ekranı bir kez daha düzeltirim.", { iz: true, phone: true })],
    ["u-burak", P("Mobil taraf benden. Sorunsa sor, kahve de olur.")],
    ["u-can", P("", { iz: true })],
  ]);
}

function memory() {
  return (g.__gunceProfiles ??= seed());
}

type Row = {
  userId: string;
  bio: string | null;
  showIz: boolean;
  showProjects: boolean;
  showThanks: boolean;
  showPhone: boolean;
};
const fromRow = (r: Row): ProfilePrefs => ({
  bio: r.bio ?? "",
  show: { iz: r.showIz, projects: r.showProjects, thanks: r.showThanks, phone: r.showPhone },
});

/** Kişilerin tercihleri (yazmamış olan varsayılanı alır) */
export async function profilePrefs(ids: string[]): Promise<Map<string, ProfilePrefs>> {
  const out = new Map<string, ProfilePrefs>();
  if (!hasDatabase) {
    const m = memory();
    for (const id of ids) out.set(id, normalizePrefs(m.get(id)));
    return out;
  }
  const rows = await db().profileSetting.findMany({ where: { userId: { in: ids } } });
  const byId = new Map(rows.map((r) => [r.userId, fromRow(r)]));
  for (const id of ids) out.set(id, byId.get(id) ?? normalizePrefs(undefined));
  return out;
}

export async function writeProfilePrefs(userId: string, p: ProfilePrefs) {
  const prefs = normalizePrefs(p);
  if (!hasDatabase) {
    memory().set(userId, prefs);
    return prefs;
  }
  const data = {
    bio: prefs.bio || null,
    showIz: prefs.show.iz,
    showProjects: prefs.show.projects,
    showThanks: prefs.show.thanks,
    showPhone: prefs.show.phone,
  };
  await db().profileSetting.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return prefs;
}
