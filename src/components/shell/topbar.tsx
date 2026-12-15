"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GunceLogo, GunceMark } from "@/components/brand/gunce-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { FocusPill, FocusPillCompact } from "@/features/focus/components";
import { GuniButton } from "@/features/guni/assistant";
import { useLayout } from "@/stores/layout";
import { activeNav, descOf } from "./nav";
import { NotificationsButton } from "./notifications";
import { MobileProfileButton, ProfileCapsule } from "./profile-menu";
import { useModule, useShell } from "./shell-context";

/** Masaüstü üst bar: sayfa konumu · tema · bildirimler · profil kapsülü. */
export function Topbar() {
  const current = activeNav(usePathname());
  const role = useShell().viewer.role;
  const menuHidden = useLayout((s) => s.menu === "hidden");
  const showMenu = useLayout((s) => s.toggleHidden);

  return (
    <header className="sticky top-[var(--viewas,0px)] z-30 mx-auto hidden h-[5.25rem] max-w-[1680px] items-center gap-3 px-5 lg:flex">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background via-background/80 to-background/0 [mask-image:linear-gradient(to_bottom,black_55%,transparent)] backdrop-blur-md" />
      <div className="relative min-w-0 flex-1">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {menuHidden ? (
            <button
              onClick={showMenu}
              title="Menüyü göster (Ctrl B)"
              className="-ml-1 flex items-center gap-1.5 rounded-lg px-1 py-0.5 transition-colors hover:bg-muted hover:text-foreground"
            >
              <GunceMark size={18} />
              Günce
            </button>
          ) : (
            <span>Günce</span>
          )}
          <span className="text-border">/</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={current?.href}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="flex items-center gap-1.5 font-medium text-foreground"
            >
              {current && <current.icon className="size-4 text-primary" />}
              {current?.label}
            </motion.span>
          </AnimatePresence>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          {current && (
            <motion.p
              key={current.href}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, delay: 0.05 }}
              className="mt-1 flex items-center gap-2 truncate font-serif text-[1.05rem] text-muted-foreground italic"
            >
              <span className="h-4 w-0.5 shrink-0 rounded-full bg-primary/50" />
              {descOf(current, role)}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <FocusPill className="relative" />
      <GuniGate className="relative" />
      <ThemeToggle className="relative" />
      <NotificationsButton className="relative" />
      <ProfileCapsule />
    </header>
  );
}

/** Güni asistanı şirkette kapalıysa başlıkta görünmez (Ayarlar › Modüller) */
function GuniGate(props: React.ComponentProps<typeof GuniButton>) {
  return useModule("guni") ? <GuniButton {...props} /> : null;
}

/** Mobil üst bar: kompakt, cam efektli. */
export function MobileHeader() {
  return (
    <header className="sticky top-[var(--viewas,0px)] z-30 flex items-center gap-2.5 border-b border-border/60 bg-glass px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 backdrop-blur-xl lg:hidden">
      <Link href="/panel" aria-label="Günce" className="flex-1">
        <GunceLogo size={26} />
      </Link>
      <FocusPillCompact />
      <GuniGate mobile />
      <ThemeToggle />
      <NotificationsButton />
      <MobileProfileButton />
    </header>
  );
}

/** Mobilde üst barda konum yok: sayfa adı ve açıklaması içeriğin başında. */
export function MobilePageIntro() {
  const pathname = usePathname();
  const current = activeNav(pathname);
  const role = useShell().viewer.role;
  // Panelde selamlama var; detay sayfalarında kendi başlıkları var
  if (!current || current.href === "/panel" || pathname !== current.href) return null;
  return (
    <div className="mb-4 pt-1 lg:hidden">
      <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-primary uppercase">
        <current.icon className="size-3.5" />
        {current.label}
      </p>
      <p className="mt-1 font-serif text-xl leading-snug text-foreground/80 italic">{descOf(current, role)}</p>
    </div>
  );
}
