"use client";

import { AvatarGrid } from "@/components/avatars/avatar-picker";
import { useAvatarId } from "@/components/avatars/avatar-registry";
import { avatarById } from "@/components/avatars/presets";
import { ROLE_LABEL } from "@/components/shell/profile-menu";
import { useShell } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { useProfile } from "@/stores/profile";
import { useWorkspace } from "@/stores/workspace";

/** Ayarlar › Profil: avatar seçimi anında uygulanır. */
export function ProfileSection() {
  const { viewer } = useShell();
  const current = useAvatarId(viewer.name);
  const setAvatar = useProfile((s) => s.setAvatar);
  const toast = useWorkspace((s) => s.toast);

  return (
    <div className="grid gap-6 md:grid-cols-[180px_1fr]">
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-muted/60 p-5 text-center">
        <Avatar name={viewer.name} size="2xl" className="shadow-soft" />
        <p className="mt-1 font-medium">{viewer.name}</p>
        <p className="text-xs text-muted-foreground">
          {ROLE_LABEL[viewer.role]} · {avatarById(current) ? `${avatarById(current)?.name} avatarı` : "Avatar yok"}
        </p>
      </div>
      <AvatarGrid
        value={current}
        onChange={(id) => {
          setAvatar(viewer.name, id);
          toast(`Avatarın artık “${avatarById(id)?.name}” ✨`);
        }}
      />
    </div>
  );
}
