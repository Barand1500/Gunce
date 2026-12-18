/**
 * Modüller: patron şirketine göre Günce'nin bölümlerini açıp kapatır (Ayarlar › Modüller).
 * Ayar şirket geneli ve sunucuda tutulur (src/server/modules.ts); herkes aynı Günce'yi görür.
 *
 * Çekirdek bölümler (Genel bakış, Akış, Görevler, Projeler, Sohbet, Ekip, Ayarlar, Hesabım) hep açıktır.
 * Bu dosya hem sunucuda hem tarayıcıda kullanılır: yalnızca saf veri ve yardımcılar içerir.
 */

export const MODULE_IDS = [
  "masam",
  "takvim",
  "cizelge",
  "onay",
  "toplanti",
  "canli",
  "mola",
  "dosyalar",
  "harcamalar",
  "elkitabi",
  "izinler",
  "hedefler",
  "anketler",
  "surumler",
  "ozet",
  "tesekkur",
  "odak",
  "guni",
] as const;

export type ModuleId = (typeof MODULE_IDS)[number];
export type ModuleState = Record<ModuleId, boolean>;

/** Yeni bir şirkette her şey açık başlar */
export const DEFAULT_MODULES: ModuleState = Object.fromEntries(MODULE_IDS.map((id) => [id, true])) as ModuleState;

export const isModuleId = (v: unknown): v is ModuleId => typeof v === "string" && (MODULE_IDS as readonly string[]).includes(v);

/** Bilinmeyen anahtarları atar, eksikleri varsayılanla tamamlar (eski kayıtlar da güvenle okunur) */
export function normalizeModules(raw: unknown): ModuleState {
  const out = { ...DEFAULT_MODULES };
  if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (isModuleId(k) && typeof v === "boolean") out[k] = v;
  }
  return out;
}

/** Sayfa adresi → o sayfayı açan modül (çekirdek sayfalar için null) */
const ROUTE_MODULE: Record<string, ModuleId> = {
  "/masam": "masam",
  "/takvim": "takvim",
  "/cizelge": "cizelge",
  "/onay": "onay",
  "/toplanti": "toplanti",
  "/canli": "canli",
  "/mola": "mola",
  "/dosyalar": "dosyalar",
  "/harcamalar": "harcamalar",
  "/el-kitabi": "elkitabi",
  "/izinler": "izinler",
  "/hedefler": "hedefler",
  "/anketler": "anketler",
  "/surumler": "surumler",
};

export function moduleOfPath(path: string): ModuleId | null {
  const clean = path.split(/[?#]/)[0];
  for (const [route, id] of Object.entries(ROUTE_MODULE)) if (clean === route || clean.startsWith(route + "/")) return id;
  return null;
}

/** Bu adres açılabilir mi (modülü kapalı bir sayfaya giden bağlantılar gizlenir) */
export function pathOn(modules: ModuleState, path: string) {
  const m = moduleOfPath(path);
  return !m || modules[m];
}
