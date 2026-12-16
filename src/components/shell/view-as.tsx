"use client";

import { motion } from "motion/react";
import { Eye, LogOut } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { stopViewAs, viewAs } from "@/features/auth/actions";
import { firstName } from "@/lib/format";
import { audit } from "@/stores/audit";
import { useWorkspace } from "@/stores/workspace";
import { useShell } from "./shell-context";

/*
 * Bakış modu: patron bir çalışanın ekranını onun gözünden görüyor.
 * Tepede ince bir şerit her sayfada hatırlatır; "Çık" deyince patronun kendi oturumuna dönülür.
 * Bu sırada yazma işlemleri engellenir (sunucuda viewOnlyBlock, arayüzde useViewOnly).
 */

/** Şerit yüksekliği: kabuk bu kadar aşağı kayar (--viewas) */
export const VIEW_AS_BAR = 36;

export const VIEW_ONLY_TEXT = "Bakış modundasın: burada yalnızca bakabilirsin.";

/** Bakış modunda mıyız? guard(): engellenmesi gereken bir yazma işleminde true döner ve nazikçe uyarır. */
export function useViewOnly() {
  const { impersonator } = useShell();
  const toast = useWorkspace((s) => s.toast);
  return {
    on: !!impersonator,
    guard: () => {
      if (!impersonator) return false;
      toast(VIEW_ONLY_TEXT, "info");
      return true;
    },
  };
}

export function ViewAsBanner() {
  const { viewer, impersonator } = useShell();
  const [busy, setBusy] = useState(false);
  if (!impersonator) return null;

  const exit = async () => {
    if (busy) return;
    setBusy(true);
    audit("member.viewEnd", { type: "member", id: viewer.id, name: viewer.name }, [`${viewer.name} olarak bakış bitti`]);
    const res = await stopViewAs();
    window.location.assign(res.ok ? `/ekip/${viewer.id}` : "/giris");
  };

  return (
    <motion.div
      role="status"
      initial={{ y: -VIEW_AS_BAR }}
      animate={{ y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-2.5 bg-foreground px-3 text-background sm:gap-3"
      style={{ height: VIEW_AS_BAR }}
    >
      <Eye className="size-4 shrink-0 opacity-70" />
      <Avatar name={viewer.name} avatar={viewer.avatar} size="xs" className="ring-1 ring-background/40" />
      <p className="min-w-0 truncate text-[13px]">
        <span className="font-semibold">{firstName(viewer.name)}</span> olarak görüyorsun
        <span className="hidden opacity-70 sm:inline"> · Sadece bakıyorsun</span>
      </p>
      <button
        type="button"
        onClick={exit}
        disabled={busy}
        className="ml-1 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-background px-3 text-xs font-semibold text-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        <LogOut className="size-3.5" />
        {busy ? "Dönülüyor…" : "Çık"}
      </button>
    </motion.div>
  );
}

/**
 * Ekip → kişi sayfası: "Onun gözünden bak" (yalnızca patron, patron olmayan biri için).
 * Açılınca işlem geçmişine yazılır ve kişinin paneli onun gözünden açılır.
 */
/** Patron için "Onun gözünden bak". `item`: profil menüsündeki satır görünümü */
export function canViewAs(viewer: { id: string; role: string }, impersonating: boolean, user: { id: string; role: string }) {
  return viewer.role === "OWNER" && !impersonating && user.id !== viewer.id && user.role !== "OWNER";
}

export function ViewAsButton({
  user,
  variant = "icon",
  className,
}: {
  user: { id: string; name: string; role: string };
  variant?: "icon" | "item";
  className?: string;
}) {
  const { viewer, impersonator } = useShell();
  const toast = useWorkspace((s) => s.toast);
  const [busy, setBusy] = useState(false);
  if (!canViewAs(viewer, !!impersonator, user)) return null;

  const open = async () => {
    if (busy) return;
    setBusy(true);
    const res = await viewAs(user.id);
    if (!res.ok) {
      setBusy(false);
      toast(res.error, "info");
      return;
    }
    audit("member.view", { type: "member", id: user.id, name: user.name }, [`${user.name} olarak bakış açıldı`]);
    // Tam yenileme: oturum çerezi artık onun; istemci önbelleği patronun verisini taşımasın
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- bilerek tam yenileme
    window.location.href = "/panel";
  };

  if (variant === "item")
    return (
      <button
        type="button"
        role="menuitem"
        onClick={open}
        disabled={busy}
        title={`${firstName(user.name)} ne görüyor? Yalnızca bakarsın, hiçbir şey değişmez.`}
        className={className}
      >
        <Eye className={busy ? "size-4 animate-pulse" : "size-4"} />
        Onun gözünden bak
      </button>
    );

  return (
    <button
      type="button"
      onClick={open}
      disabled={busy}
      title={`Onun gözünden bak: ${firstName(user.name)} ne görüyor? Yalnızca bakarsın, hiçbir şey değişmez.`}
      aria-label="Onun gözünden bak"
      className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-card/80 text-muted-foreground backdrop-blur transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-60"
    >
      <Eye className={busy ? "size-4 animate-pulse" : "size-4"} />
    </button>
  );
}
