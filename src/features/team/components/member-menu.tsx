"use client";

import { Ellipsis, Pencil, Phone, UserMinus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { canViewAs, ViewAsButton } from "@/components/shell/view-as";
import { Floating } from "@/components/ui/floating";
import { formatPhone } from "@/features/account/data";
import { cn } from "@/lib/utils";
import type { User } from "@/server/types";

// Her satır tek satır ve aynı yükseklikte; vurgu yalnızca üzerine gelince / klavye odağında
const ROW =
  "flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm whitespace-nowrap outline-none transition-colors hover:bg-muted focus-visible:bg-muted disabled:opacity-60 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted-foreground";

/**
 * Profilin "⋯" menüsü: seyrek kullanılanlar tek yerde (onun gözünden bak, ara, düzenle, ekipten çıkar).
 * Gösterecek bir şey yoksa hiç çizilmez. Ok tuşlarıyla gezilir, Esc kapatır.
 */
export function MemberMenu({
  user,
  phone,
  canManage,
  onEdit,
  onRemove,
}: {
  user: User;
  /** Telefon yalnızca paylaşıldıysa gelir */
  phone?: string;
  canManage: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { viewer, impersonator } = useShell();
  const anchor = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // Klavyeyle açıldıysa ilk satıra odaklanılır (fareyle açılınca hiçbir satır vurgulu başlamaz)
  const [byKey, setByKey] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const viewAs = canViewAs(viewer, !!impersonator, user);

  const items = () => [...(list.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
  useEffect(() => {
    if (!open || !byKey) return;
    const id = requestAnimationFrame(() => items()[0]?.focus());
    return () => cancelAnimationFrame(id);
  }, [open, byKey]);

  if (!viewAs && !phone && !canManage) return null;
  const close = () => {
    setOpen(false);
    setConfirm(false);
  };
  const first = user.name.split(" ")[0];
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const all = items();
    const i = all.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? all.length - 1
          : (i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length;
    all[next]?.focus();
  };

  return (
    <>
      <button
        ref={anchor}
        type="button"
        onClick={(e) => {
          if (open) return close();
          setByKey(e.detail === 0);
          setOpen(true);
        }}
        aria-label="Diğer işlemler"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Diğer işlemler"
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full border bg-card/80 text-muted-foreground backdrop-blur transition-colors hover:text-foreground",
          open ? "border-primary/40 text-foreground" : "border-border hover:border-primary/40",
        )}
      >
        <Ellipsis className="size-4" />
      </button>
      <Floating
        anchor={anchor}
        open={open}
        onClose={close}
        width={232}
        align="end"
        label={`${first} için işlemler`}
        className="sm:p-1.5"
      >
        <div ref={list} role="menu" aria-label={`${first} için işlemler`} onKeyDown={onKeyDown} className="flex flex-col">
          {viewAs && <ViewAsButton user={user} variant="item" className={ROW} />}
          {phone && (
            <a role="menuitem" href={`tel:${phone.replace(/[^\d+]/g, "")}`} onClick={close} className={ROW}>
              <Phone />
              Ara
              <span className="ml-auto text-xs text-muted-foreground tabular-nums">{formatPhone(phone)}</span>
            </a>
          )}
          {canManage && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                onEdit();
              }}
              className={ROW}
            >
              <Pencil />
              Bilgilerini düzenle
            </button>
          )}
          {canManage && (
            <>
              <div role="separator" className="mx-1 my-1 border-t border-border/70" />
              {confirm ? (
                <div className="flex h-10 items-center gap-1 pl-2.5 text-sm">
                  <span className="flex-1 whitespace-nowrap text-destructive">Çıkarılsın mı?</span>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => setConfirm(false)}
                    className="h-8 rounded-lg px-2 text-muted-foreground outline-none hover:text-foreground focus-visible:bg-muted"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    autoFocus
                    onClick={() => {
                      close();
                      onRemove();
                    }}
                    className="h-8 rounded-lg bg-destructive px-2.5 font-medium text-destructive-foreground outline-none focus-visible:ring-2 focus-visible:ring-destructive/40"
                  >
                    Evet
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => setConfirm(true)}
                  className={cn(
                    ROW,
                    "text-destructive hover:bg-destructive/10 focus-visible:bg-destructive/10 [&>svg]:text-destructive",
                  )}
                >
                  <UserMinus />
                  Ekipten çıkar
                </button>
              )}
            </>
          )}
        </div>
      </Floating>
    </>
  );
}
