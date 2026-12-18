import "server-only";
import { activePeople, listExpenses } from "@/features/expenses/server";
import { canDecide as canDecideExpense } from "@/features/expenses/rules";
import { listPages as hbListPages, listSignatures as hbListSignatures } from "@/features/handbook/server";
import { pendingFor as leavesPendingFor } from "@/features/leave/server";
import { pendingCount as surveysPending } from "@/features/surveys/server";
import type { ModuleState } from "@/lib/modules";
import type { Scope } from "./scope";
import type { User } from "./types";

/**
 * "Seni bekleyenler" — kişinin elini bekleyen işlerin özeti (Genel bakış satırı, Hızlı onay masası).
 *
 * Her kalem: ne (kind), kaç tane (count), nereye gidilir (href) ve kısa ad (label: "rapor", "harcama"…).
 * Yalnızca sayısı > 0 olanlar ve modülü açık olanlar döner. Sayılar SUNUCUDA, kişinin kapsamıyla hesaplanır;
 * başkasının ayrıntısı gitmez, yalnızca sayı.
 *
 *   Patron / müdür → onay bekleyen raporlar, incelemedeki görevler, cepten harcamalar, izin dilekçeleri
 *   Herkes        → imzası beklenen El kitabı sayfaları, düzeltme istenen kendi raporları, yanıt bekleyen anketler
 */

export type WaitingKind = "report" | "expense" | "leave" | "task" | "signature" | "survey";
export type WaitingItem = {
  kind: WaitingKind;
  count: number;
  href: string;
  /** Kısa ad, sayının yanında okunur: "3 rapor" */
  label: string;
  /** Uzun açıklama (ipucu / ekran okuyucu): "Hızlı onayda bekleyen rapor" */
  title?: string;
};

export type WaitingCtx = { viewer: User; scope: Scope; modules: ModuleState; now: string };

/** Kalemlerin sabit sırası (en sık iş önce) */
const ORDER: WaitingKind[] = ["report", "leave", "expense", "task", "signature", "survey"];

export async function waitingSummary({ viewer, scope, modules, now }: WaitingCtx): Promise<WaitingItem[]> {
  const out: WaitingItem[] = [];
  const decider = scope.level !== "self" && !scope.viewOnly;

  /* Raporlar */
  if (decider) {
    const n = scope.reports.filter((r) => r.status === "SUBMITTED" && r.userId !== viewer.id).length;
    if (n)
      out.push({
        kind: "report",
        count: n,
        href: modules.onay ? "/onay?tur=rapor" : "/akis",
        label: "rapor",
        title: "Onay bekleyen günlük rapor",
      });
  }
  // Düzeltme istenen kendi raporları: son 7 gün (eskisi artık "bekleyen" değil, Akış'ta durur)
  const weekAgo = Date.parse(now) - 7 * 86_400_000;
  const fix = scope.reports.filter(
    (r) => r.userId === viewer.id && r.status === "CHANGES_REQUESTED" && Date.parse(r.createdAt) >= weekAgo,
  ).length;
  if (fix)
    out.push({ kind: "report", count: fix, href: "/akis", label: "rapor düzeltmesi", title: "Raporuna düzeltme istendi" });

  /* Görevler: incelemede bekleyenler (karar veren gözüyle) */
  if (decider) {
    // Onay masasıyla aynı kural: sorumlularından biri bakan değilse (bkz. features/review/server.ts)
    const n = scope.tasks.filter(
      (t) => t.status === "REVIEW" && t.assigneeId !== viewer.id && !t.assigneeIds?.includes(viewer.id),
    ).length;
    if (n) out.push({ kind: "task", count: n, href: modules.onay ? "/onay?tur=gorev" : "/gorevler", label: "görev", title: "İncelemede bekleyen görev" });
  }

  /* Harcamalar ve izinler: yalnızca karar verebildikleri (patron / kişinin şube müdürü) */
  const actor = { id: viewer.id, role: viewer.role, branchId: viewer.branchId };
  if (decider && modules.harcamalar) {
    const [people, pending] = await Promise.all([activePeople(), listExpenses({ pending: true })]);
    const n = pending.filter((e) => e.status === "SUBMITTED" && canDecideExpense(e, actor, people)).length;
    if (n)
      out.push({ kind: "expense", count: n, href: modules.onay ? "/onay?tur=harcama" : "/harcamalar", label: "harcama", title: "Onay bekleyen cepten harcama" });
  }
  if (decider && modules.izinler) {
    const n = (await leavesPendingFor(actor)).length;
    if (n) out.push({ kind: "leave", count: n, href: modules.onay ? "/onay?tur=izin" : "/izinler", label: "izin dilekçesi", title: "Karar bekleyen izin dilekçesi" });
  }

  /* El kitabı: imzası beklenen sayfalar (herkes kendi imzası için) */
  if (modules.elkitabi && !scope.viewOnly) {
    const [pages, mine] = await Promise.all([hbListPages(), hbListSignatures({ userId: viewer.id })]);
    const n = pages.filter(
      (p) => p.required && !mine.some((s) => s.pageId === p.id && s.epoch === p.signEpoch),
    ).length;
    if (n) out.push({ kind: "signature", count: n, href: "/el-kitabi", label: "imza", title: "İmzanı bekleyen El kitabı sayfası" });
  }

  /* Anketler: yanıtını bekleyenler (herkes kendi yanıtı için) */
  if (modules.anketler && !scope.viewOnly) {
    const n = await surveysPending({ id: viewer.id, role: viewer.role, branchId: viewer.branchId });
    if (n) out.push({ kind: "survey", count: n, href: "/anketler", label: "anket", title: "Yanıtını bekleyen anket" });
  }

  return out.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}
