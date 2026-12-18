"use client";

import { Mountain } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useModule } from "@/components/shell/shell-context";
import { projectGoals } from "../actions";

/**
 * Proje sayfasında küçük etiket: bu projeye bağlı, bu ya da gelecek dönemin hedefi varsa "Hedef: …".
 * Hedefler modülü kapalıysa hiç sorulmaz, görünmez.
 */
export function GoalTag({ projectId }: { projectId: string }) {
  const on = useModule("hedefler");
  const [goals, setGoals] = useState<{ id: string; title: string; period: string }[]>([]);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    projectGoals(projectId)
      .then((r) => alive && setGoals(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [on, projectId]);
  if (!on || !goals.length) return null;
  const g = goals[0];
  return (
    <Link
      href={`/hedefler?donem=${g.period}&hedef=${g.id}`}
      className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      title={goals.map((x) => x.title).join(" · ")}
    >
      <Mountain className="size-4 shrink-0" />
      <span className="truncate">
        Hedef: {g.title}
        {goals.length > 1 ? ` +${goals.length - 1}` : ""}
      </span>
    </Link>
  );
}
