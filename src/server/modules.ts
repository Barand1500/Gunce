import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { type ModuleId, type ModuleState, DEFAULT_MODULES, normalizeModules } from "@/lib/modules";
import { db, hasDatabase } from "./db";

/*
 * Modüller — şirket geneli, sunucuda tutulur (src/lib/modules.ts).
 * Veritabanı varsa `setting` tablosundaki "modules" anahtarı; yoksa (demo modu) bellek.
 * Demo belleği geliştirmede dosya değişince kaybolmasın diye globalThis'te durur;
 * sunucu yeniden başlayınca varsayılana (hepsi açık) döner.
 */

const KEY = "modules";
const g = globalThis as unknown as { __gunceModules?: ModuleState };

/** Şirketin modül durumu (aynı istek içinde tek okuma). Okunamazsa her şey açık sayılır. */
export const getModules = cache(async (): Promise<ModuleState> => {
  // Önceden derlenen sayfaya gömülmesin: her istekte güncel durum okunur
  await connection();
  if (!hasDatabase) return normalizeModules(g.__gunceModules ?? DEFAULT_MODULES);
  try {
    const row = await db().setting.findUnique({ where: { key: KEY } });
    return normalizeModules(row?.value);
  } catch (e) {
    console.warn("[Günce] modüller okunamadı, hepsi açık sayılıyor", e);
    return { ...DEFAULT_MODULES };
  }
});

export async function writeModules(next: ModuleState, by: string) {
  const value = normalizeModules(next);
  if (!hasDatabase) {
    g.__gunceModules = value;
    return value;
  }
  await db().setting.upsert({
    where: { key: KEY },
    create: { key: KEY, value, updatedBy: by },
    update: { value, updatedBy: by },
  });
  return value;
}

/**
 * Modülü kapalı bir sayfaya adresle gelinirse: sayfa hiç açılmaz, panele dönülür.
 * Sayfaların en başında çağrılır (`await requireModule("mola")`).
 */
export async function requireModule(id: ModuleId) {
  const modules = await getModules();
  if (!modules[id]) redirect("/panel?kapali=" + id);
}

/** API uçları için: modül kapalıysa verilecek 404 yanıtı (açıksa null) */
export async function moduleClosedResponse(id: ModuleId): Promise<Response | null> {
  const modules = await getModules();
  return modules[id] ? null : Response.json({ ok: false, error: "Bu modül kapalı" }, { status: 404 });
}
