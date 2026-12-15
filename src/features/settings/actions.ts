"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ModuleState, MODULE_IDS } from "@/lib/modules";
import { can } from "@/server/auth/permissions";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { getModules, writeModules } from "@/server/modules";

/*
 * Ayarlar eylemleri. Yetki HER ZAMAN burada, sunucuda denetlenir:
 * arayüzde gizlemek yalnızca kolaylıktır.
 */

type Result = { ok: true; modules: ModuleState } | { ok: false; error: string };

const patchSchema = z.object(Object.fromEntries(MODULE_IDS.map((id) => [id, z.boolean().optional()]))).strict();

/** Modülleri aç/kapat (yalnızca patron; bakış modunda değil). Yalnızca gönderilen anahtarlar değişir. */
export async function saveModules(input: unknown): Promise<Result> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  const s = (await getSession())!;
  if (!can(s.user, "settings.manage")) return { ok: false, error: "Modülleri yalnızca patron açıp kapatabilir" };

  const parsed = patchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Geçersiz modül" };
  const patch = Object.fromEntries(Object.entries(parsed.data).filter(([, v]) => typeof v === "boolean")) as Partial<ModuleState>;

  const modules = await writeModules({ ...(await getModules()), ...patch }, s.user.id);
  // Kabuk (menü) ve sayfalar yeni duruma göre yeniden çizilsin
  revalidatePath("/", "layout");
  return { ok: true, modules };
}
