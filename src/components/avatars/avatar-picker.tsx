"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Shuffle } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useProfile } from "@/stores/profile";
import { useWorkspace } from "@/stores/workspace";
import { useAvatarId } from "./avatar-registry";
import { AvatarArt } from "./avatar-art";
import { ANIMAL_AVATARS, AVATARS, DEV_AVATARS, FORMAL_AVATARS, HUMAN_AVATARS, avatarById, type AvatarSpec } from "./presets";

const GROUPS: { label: string; items: AvatarSpec[] }[] = [
  { label: "İnsanlar", items: HUMAN_AVATARS },
  { label: "Yazılımcılar", items: DEV_AVATARS },
  { label: "Hayvanlar", items: ANIMAL_AVATARS },
  { label: "Resmî", items: FORMAL_AVATARS },
];
/** Gruplar arası sıralı animasyon için her grubun başlangıç sırası */
const OFFSETS = GROUPS.map((_, gi) => GROUPS.slice(0, gi).reduce((n, g) => n + g.items.length, 0));

/** Hazır avatarlar arasından seçim ızgarası — insanlar, hayvanlar ve resmî (ayarlar sayfasında da kullanılır). */
export function AvatarGrid({
  value,
  onChange,
  className,
}: {
  value?: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("space-y-4", className)}>
      {GROUPS.map((g, gi) => (
        <section key={g.label}>
          <p className="mb-2 flex items-center gap-2 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            {g.label}
            <span className="h-px flex-1 bg-border" />
          </p>
          <div className="grid grid-cols-5 gap-2.5 sm:gap-3">
            {g.items.map((a, j) => (
              <AvatarChoice
                key={a.id}
                a={a}
                i={OFFSETS[gi] + j}
                active={a.id === value}
                onChange={onChange}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function AvatarChoice({
  a,
  i,
  active,
  onChange,
}: {
  a: AvatarSpec;
  i: number;
  active: boolean;
  onChange: (id: string) => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={() => onChange(a.id)}
      aria-label={a.name}
      aria-pressed={active}
      initial={{ opacity: 0, scale: 0.6, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 22, delay: i * 0.02 }}
      whileHover={{ y: -4, rotate: i % 2 ? 4 : -4 }}
      whileTap={{ scale: 0.88 }}
      className="group relative flex flex-col items-center gap-1"
    >
      <span
        className={cn(
          "relative block aspect-square w-full overflow-hidden rounded-full ring-offset-2 ring-offset-card transition-shadow",
          active ? "ring-[3px] ring-primary" : "ring-1 ring-border group-hover:ring-primary/40",
        )}
      >
        <AvatarArt spec={a} className="size-full" />
      </span>
      <AnimatePresence>
        {active && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            className="absolute -top-0.5 -right-0.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card"
          >
            <Check className="size-3" strokeWidth={3} />
          </motion.span>
        )}
      </AnimatePresence>
      <span className={cn("text-[11px] font-medium", active ? "text-foreground" : "text-muted-foreground")}>
        {a.name}
      </span>
    </motion.button>
  );
}

/** Avatar seçme paneli — profil menüsünden açılır. */
export function AvatarPicker({ name }: { name: string }) {
  const open = useWorkspace((s) => s.avatarPickerOpen);
  const setOpen = useWorkspace((s) => s.setAvatarPicker);
  const toast = useWorkspace((s) => s.toast);
  const setAvatar = useProfile((s) => s.setAvatar);
  const current = useAvatarId(name);
  const [draft, setDraft] = useState<string | undefined>();
  const selected = draft ?? current;
  const spec = avatarById(selected);

  const close = () => {
    setOpen(false);
    setDraft(undefined);
  };

  return (
    <Sheet open={open} onClose={close} title="Avatarını seç">
      <div className="px-5 pb-6">
        <div className="flex items-center gap-4 rounded-2xl bg-muted/60 p-4">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={selected}
              initial={{ scale: 0.5, rotate: -20, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={{ scale: 0.5, rotate: 20, opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 20 }}
            >
              <Avatar name={name} avatar={selected} size="xl" className="shadow-soft" />
            </motion.div>
          </AnimatePresence>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-semibold tracking-tight">{name}</p>
            <p className="text-sm text-muted-foreground">
              {spec ? (
                <>
                  <span className="font-medium text-foreground/80">{spec.name}</span> avatarı · Herkes seni böyle
                  görecek.
                </>
              ) : (
                "Henüz avatar seçmedin."
              )}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Rastgele seç"
            onClick={() => {
              const others = AVATARS.filter((a) => a.id !== selected);
              setDraft(others[Math.floor(Math.random() * others.length)].id);
            }}
          >
            <Shuffle className="size-4" />
          </Button>
        </div>
        <AvatarGrid
          value={selected}
          onChange={setDraft}
          className="mt-5 max-h-[52dvh] overflow-y-auto px-1 pt-1 pb-1 sm:max-h-[min(64dvh,38rem)]"
        />
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Vazgeç
          </Button>
          <Button
            disabled={!draft || draft === current}
            onClick={() => {
              if (draft) setAvatar(name, draft);
              toast("Yeni avatarın hazır ✨");
              close();
            }}
          >
            Kaydet
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
