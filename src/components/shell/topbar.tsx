"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GunceLogo } from "@/components/brand/gunce-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { activeNav } from "./nav";
import { NotificationsButton } from "./notifications";
import { MobileProfileButton, ProfileCapsule } from "./profile-menu";

/** Masaüstü üst bar: sayfa konumu · tema · bildirimler · profil kapsülü. */
export function Topbar() {
  const current = activeNav(usePathname());

  return (
    <header className="sticky top-0 z-30 hidden h-[4.75rem] items-center gap-3 px-8 lg:flex">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background via-background/80 to-background/0 backdrop-blur-md [mask-image:linear-gradient(to_bottom,black_55%,transparent)]" />
      <div className="relative flex flex-1 items-center gap-2 text-sm text-muted-foreground">
        <span>Günce</span>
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
      <ThemeToggle className="relative" />
      <NotificationsButton className="relative" />
      <ProfileCapsule />
    </header>
  );
}

/** Mobil üst bar: kompakt, cam efektli. */
export function MobileHeader() {
  return (
    <header className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-border/60 bg-glass px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 backdrop-blur-xl lg:hidden">
      <Link href="/panel" aria-label="Günce" className="flex-1">
        <GunceLogo size={26} />
      </Link>
      <ThemeToggle />
      <NotificationsButton />
      <MobileProfileButton />
    </header>
  );
}
