import type { Metadata } from "next";
import { Suspense } from "react";
import { ExpensesView } from "@/features/expenses/components/expenses-view";
import { getExpenses } from "@/server/repo";
import { requireModule } from "@/server/modules";

export const metadata: Metadata = { title: "Harcamalar" };

type Search = { ay?: string; kart?: string; masraf?: string };

/**
 * Harcamalar — şirket kartları, kendi cebinden masraflar ve ay sonu zarfı (PDF).
 * `?ay=YYYY-MM` ayı, `?kart=` kartı, `?masraf=` bir harcamayı açar (bildirimlerden gelinir).
 */
export default function ExpensesPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <Suspense fallback={null}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

/** Modül kapalıysa sayfa açılmaz (Ayarlar › Modüller) */
async function Gate({ searchParams }: { searchParams: Promise<Search> }) {
  await requireModule("harcamalar");
  const sp = await searchParams;
  const data = await getExpenses(sp.ay);
  return (
    <ExpensesView
      key={`${data.month}-${sp.masraf ?? ""}`}
      data={data}
      initialCard={sp.kart}
      initialExpense={sp.masraf}
    />
  );
}
