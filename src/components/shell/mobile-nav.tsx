"use client";

import { motion } from "motion/react";
import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { activeNav, NAV } from "./nav";

/** Mobil alt menü — ortada yükseltilmiş "Rapor yaz" düğmesi. */
export function MobileNav() {
  const pathname = usePathname();
  const current = activeNav(pathname);
  const openComposer = useWorkspace((s) => s.setComposer);
  const items = NAV.filter((n) => n.mobile);
  const left = items.slice(0, 2);
  const right = items.slice(2);

  const Item = ({ item }: { item: (typeof items)[number] }) => {
    const active = current?.href === item.href;
    return (
      <Link
        href={item.href}
        className={cn(
          "relative flex flex-1 flex-col items-center gap-1 py-2 text-[10.5px] font-medium transition-colors",
          active ? "text-primary" : "text-muted-foreground",
        )}
      >
        {active && (
          <motion.span
            layoutId="mnav-pill"
            className="absolute top-1 h-8 w-14 rounded-full bg-primary/12"
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
          />
        )}
        <motion.span whileTap={{ scale: 0.85 }} className="relative grid h-8 place-items-center">
          <item.icon className="size-[21px]" strokeWidth={active ? 2.3 : 1.9} />
        </motion.span>
        <span className="relative">{item.label}</span>
      </Link>
    );
  };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:hidden">
      <div className="relative flex items-end rounded-[1.6rem] border border-border/70 bg-glass px-2 shadow-soft backdrop-blur-xl">
        {left.map((i) => (
          <Item key={i.href} item={i} />
        ))}
        <div className="flex w-20 shrink-0 justify-center">
          <motion.button
            onClick={() => openComposer(true)}
            aria-label="Rapor yaz"
            whileTap={{ scale: 0.9 }}
            className="relative -mt-7 mb-2 grid size-[3.6rem] place-items-center rounded-full text-brand-foreground shadow-[0_10px_24px_-6px_var(--primary)] ring-4 ring-background"
            style={{ background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" }}
          >
            <Plus className="size-7" strokeWidth={2.4} />
          </motion.button>
        </div>
        {right.map((i) => (
          <Item key={i.href} item={i} />
        ))}
      </div>
    </nav>
  );
}
