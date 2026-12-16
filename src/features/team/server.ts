import "server-only";
import { db, hasDatabase } from "@/server/db";
import { DEFAULT_PREFS, normalizePrefs, type ProfilePrefs } from "./profile";

/*
 * Profil vitrini — sunucu tarafı. Veritabanı varsa profile_setting tablosu; yoksa (demo modu) bellek
 * (globalThis; sunucu yeniden başlayınca örnek tercihlere döner).
 */

const g = globalThis as unknown as { __gunceProfiles?: Map<string, ProfilePrefs>; __gunceProfilesV?: number };

/** Örnek verinin sürümü: artınca çalışan sunucunun belleği, yazılanlar korunarak yeni alanlarla tamamlanır */
const SEED_V = 2;

/** Bugünden `days` gün sonrasının "AA-GG"si (örnek doğum günleri bugüne göre dursun) */
const monthDay = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Örnek veri: birkaç arkadaş izini ve kısa bir tanıtımı paylaşıyor, demo canlı görünsün */
function seed() {
  const P = (
    bio: string,
    show: Partial<ProfilePrefs["show"]> = {},
    tags: string[] = [],
    birthday = "",
  ): ProfilePrefs => ({
    bio,
    tags,
    birthday,
    show: { ...DEFAULT_PREFS.show, ...show },
  });
  // Elif'in doğum günü bugün (açık), Zeynep'inki 4 gün sonra (açık), Burak'ınki yarın ama GİZLİ;
  // Emre'nin Günce yıldönümü bu hafta (bkz. mock/data.ts joinDates)
  return new Map<string, ProfilePrefs>([
    ["u-owner", P("Kapadokya'dan Antalya'ya; işi de çayı da demli severim.", { iz: true, anniversary: true }, ["Satış", "Müşteri ilişkileri", "Bütçe"])],
    ["u-mgr", P("Kod incelemesi ve iyi bir filtre kahvesi. Kapım hep açık.", { iz: true, phone: true, anniversary: true }, ["Mimari", "Kod incelemesi", "Planlama", "PostgreSQL"])],
    ["u-elif", P("Veritabanları, kediler ve uzun yürüyüşler 🐈", { iz: true, birthday: true, anniversary: true }, ["SQL", "API tasarımı", "Node.js", "Performans"], monthDay(0))],
    ["u-zeynep", P("Piksellere takıntılıyım; her ekranı bir kez daha düzeltirim.", { iz: true, phone: true, birthday: true }, ["Figma", "Tasarım sistemi", "İkonlar"], monthDay(4))],
    ["u-burak", P("Mobil taraf benden. Sorunsa sor, kahve de olur.", {}, ["React Native", "Flutter", "App Store"], monthDay(1))],
    ["u-can", P("", { iz: true, anniversary: true }, ["React", "Next.js", "Docker"])],
    ["u-ahmet", P("", {}, ["React", "Tailwind", "Erişilebilirlik"])],
    ["u-selin", P("", {}, ["Test otomasyonu", "Playwright"])],
  ]);
}

function memory() {
  const m = (g.__gunceProfiles ??= seed());
  if (g.__gunceProfilesV !== SEED_V) {
    // Eski sürümün belleği: kişinin yazdıkları kalır, yeni alanlar (etiket, doğum günü) örnekten gelir
    for (const [id, s] of seed()) {
      const cur = m.get(id) as Partial<ProfilePrefs> | undefined;
      if (!cur) m.set(id, s);
      else
        m.set(id, {
          bio: cur.bio ?? s.bio,
          tags: cur.tags?.length ? cur.tags : s.tags,
          birthday: cur.birthday || s.birthday,
          show: { ...s.show, ...cur.show, birthday: cur.show?.birthday ?? s.show.birthday, anniversary: cur.show?.anniversary ?? s.show.anniversary },
        });
    }
    g.__gunceProfilesV = SEED_V;
  }
  return m;
}

type Row = {
  userId: string;
  bio: string | null;
  showIz: boolean;
  showProjects: boolean;
  showThanks: boolean;
  showPhone: boolean;
  tags: unknown;
  birthday: string | null;
  showBirthday: boolean;
  showAnniversary: boolean;
};
const fromRow = (r: Row): ProfilePrefs =>
  normalizePrefs({
    bio: r.bio ?? "",
    tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
    birthday: r.birthday ?? "",
    show: {
      iz: r.showIz,
      projects: r.showProjects,
      thanks: r.showThanks,
      phone: r.showPhone,
      birthday: r.showBirthday,
      anniversary: r.showAnniversary,
    },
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
    tags: prefs.tags,
    birthday: prefs.birthday || null,
    showBirthday: prefs.show.birthday,
    showAnniversary: prefs.show.anniversary,
  };
  await db().profileSetting.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return prefs;
}
