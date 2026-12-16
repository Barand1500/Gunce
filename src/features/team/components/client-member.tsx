"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { NotFoundCard } from "@/features/projects/components/client-project";
import type { BoardData } from "@/server/repo";
import { useWorkspace, useWorkspaceHydrated } from "@/stores/workspace";
import { emptyHeat } from "../empty-heat";
import { MemberView } from "./member-view";
import { isAssigned } from "@/features/tasks/assignees";

/**
 * Sunucuda olmayan (bu tarayıcıda eklenen) kişinin profili.
 * TODO(Aşama 1): kişiler veritabanına yazılınca bu bileşen kalkar.
 */
export function ClientMember({ id, base }: { id: string; base: BoardData }) {
  const hydrated = useWorkspaceHydrated();
  const user = useWorkspace((s) => s.addedMembers.find((u) => u.id === id));
  const removed = useWorkspace((s) => s.removedMemberIds.includes(id));

  if (!hydrated) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (!user || removed)
    return <NotFoundCard href="/ekip" label="Ekip" text="Bu kişi bulunamadı ya da ekipten çıkarılmış." />;
  return (
    <MemberView
      data={{
        now: base.now,
        likes: 0,
        user,
        users: base.users,
        limited: false,
        show: { iz: true, projects: true, thanks: true, phone: true, birthday: false, anniversary: false },
        bio: "",
        tags: [],
        celebrations: [],
        prefs: null,
        projects: base.projects.filter((p) => p.memberIds.includes(id)),
        heat: emptyHeat(base.now),
        presence: undefined,
        reports: [],
        tasks: base.tasks.filter((t) => isAssigned(t, id)),
      }}
    />
  );
}
