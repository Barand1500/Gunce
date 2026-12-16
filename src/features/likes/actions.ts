"use server";

import { z } from "zod";
import { getSession, viewOnlyBlock } from "@/server/auth/session";
import { likeReport } from "@/server/repo";

/*
 * Rapor beğenisi eylemi. Kim beğendiği oturumdan gelir (girdiden değil); rapor bakanın akışında
 * olmalı ve kendi raporu olmamalı (repo.likeReport denetler). Bakış modunda çalışmaz.
 */

const id = z.string().trim().min(1).max(64);

export async function toggleReportLike(
  reportId: unknown,
): Promise<{ ok: true; likedBy: string[] } | { ok: false; error: string }> {
  const block = await viewOnlyBlock();
  if (block) return { ok: false, error: block };
  if (!(await getSession())) return { ok: false, error: "Oturum bulunamadı" };
  const parsed = id.safeParse(reportId);
  if (!parsed.success) return { ok: false, error: "Geçersiz rapor" };
  return likeReport(parsed.data);
}
