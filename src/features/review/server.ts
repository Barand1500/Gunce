import "server-only";
import { activePeople, listCategories, listExpenses, toView } from "@/features/expenses/server";
import { canDecide as canDecideExpense } from "@/features/expenses/rules";
import { allowanceOf, awayBetween, listAllowances, listLeaves, pendingFor } from "@/features/leave/server";
import { piggy } from "@/features/leave/types";
import type { ModuleState } from "@/lib/modules";
import type { Scope } from "@/server/scope";
import type { User } from "@/server/types";

/**
 * Onay masası (Hızlı onay) — karar bekleyen her şey tek destede:
 *   rapor · görev teslimi (incelemede) · cepten harcama · izin dilekçesi.
 *
 * Her şey SUNUCUDA, bakanın karar verebildikleriyle süzülür. Raporların ve görevlerin kararı şimdilik
 * tarayıcıda tutulur (Akış ve Görevler gibi); harcama ve izin kararı sunucu eylemiyle verilir.
 */
export async function reviewDesk(viewer: User, scope: Scope, modules: ModuleState) {
  const actor = { id: viewer.id, role: viewer.role, branchId: viewer.branchId };
  const assignedToMe = (t: { assigneeId: string; assigneeIds?: string[] }) =>
    t.assigneeId === viewer.id || !!t.assigneeIds?.includes(viewer.id);

  const [people, pendingExp, categories] = modules.harcamalar
    ? await Promise.all([activePeople(), listExpenses({ pending: true }), listCategories()])
    : [await activePeople(), [], []];

  const expenses = pendingExp
    .filter((e) => e.status === "SUBMITTED" && canDecideExpense(e, actor, people))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(toView);

  let leaves: {
    leave: Awaited<ReturnType<typeof pendingFor>>[number];
    piggy: ReturnType<typeof piggy> | null;
    /** O günlerde başka kim yok (onaylı) — karar verirken bilinsin */
    alsoAway: string[];
  }[] = [];
  if (modules.izinler) {
    const [pend, all, allowances] = await Promise.all([pendingFor(actor), listLeaves(), listAllowances()]);
    leaves = await Promise.all(
      pend.map(async (l) => {
        const away = await awayBetween(actor, l.start, l.end);
        return {
          leave: l,
          piggy:
            l.kind === "ANNUAL" ? piggy(all, l.userId, Number(l.start.slice(0, 4)), allowanceOf(allowances, l.userId)) : null,
          alsoAway: [...new Set(away.filter((a) => !a.pending && a.userId !== l.userId).map((a) => a.userId))],
        };
      }),
    );
  }

  return {
    /** İncelemede bekleyen görevler (sorumlusu bakan değilse). Güncel durum tarayıcıdaki yamalarla birleşir. */
    tasks: scope.tasks.filter((t) => t.status === "REVIEW" && !assignedToMe(t)),
    expenses,
    categories,
    leaves,
  };
}

export type ReviewDesk = Awaited<ReturnType<typeof reviewDesk>>;
