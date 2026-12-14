"use client";

import { useMemo } from "react";
import { AvatarRegistry } from "@/components/avatars/avatar-registry";
import { useShell } from "@/components/shell/shell-context";
import { useWorkspace } from "@/stores/workspace";

/**
 * Avatar kaydına istemcide eklenen/düzenlenen kişileri de katar.
 * Böylece yeni eklenen bir kişinin avatarı her yerde (görev kartı, proje, ekip) görünür.
 */
export function MemberAvatars({ children }: { children: React.ReactNode }) {
  const { users } = useShell();
  const added = useWorkspace((s) => s.addedMembers);
  const patches = useWorkspace((s) => s.memberPatches);
  const map = useMemo(() => {
    const all = [...users, ...added].map((u) => ({ ...u, ...patches[u.id] }));
    return Object.fromEntries(all.map((u) => [u.name, u.avatar]));
  }, [users, added, patches]);
  return <AvatarRegistry map={map}>{children}</AvatarRegistry>;
}
