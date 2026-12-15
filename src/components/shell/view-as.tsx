"use client";

import { motion } from "motion/react";
import { Eye, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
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

function useMinutesLeft(expiresAt?: string) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!expiresAt) return;
    const tick = () => setLeft(Math.max(0, Math.ceil((Date.parse(expiresAt) - Date.now()) / 60_000)));
    tick();
    const t = setInterval(tick, 20_000);
    return () => clearInterval(t);
  }, [expiresAt]);
  return left;
}

export function ViewAsBanner() {
  const { viewer, impersonator } = useShell();
  const [busy, setBusy] = useState(false);
  const left = useMinutesLeft(impersonator?.expiresAt);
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
        {left !== null && <span className="hidden opacity-60 md:inline"> · {left} dk kaldı</span>}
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
export function ViewAsButton({ user }: { user: { id: string; name: string; role: string } }) {
  const { viewer, impersonator } = useShell();
  const toast = useWorkspace((s) => s.toast);
  const [busy, setBusy] = useState(false);
  if (viewer.role !== "OWNER" || impersonator || user.id === viewer.id || user.role === "OWNER") return null;

  const open = async () => {
    if (busy) return;
    setBusy(true);
    const res = await viewAs(user.id);
    if (!res.ok) {
      setBusy(false);
      toast(res.error, "info");
      return;
    }
    audit("member.view", { type: "member", id: user.id, name: user.name }, [`${user.name} olarak bakış açıldı · 1 saat`]);
    // Tam yenileme: oturum çerezi artık onun; istemci önbelleği patronun verisini taşımasın
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- bilerek tam yenileme
    window.location.href = "/panel";
  };

  return (
    <button
      type="button"
      onClick={open}
      disabled={busy}
      title={`${firstName(user.name)} ne görüyor? Bir saatliğine onun gözünden bak; hiçbir şey değiştiremezsin.`}
      className="flex h-10 items-center gap-2 rounded-xl border border-border bg-card/80 px-3 text-sm font-medium text-muted-foreground backdrop-blur transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-60"
    >
      <Eye className={busy ? "size-4 animate-pulse" : "size-4"} />
      <span className="hidden sm:inline">{busy ? "Açılıyor…" : "Onun gözünden bak"}</span>
    </button>
  );
}
