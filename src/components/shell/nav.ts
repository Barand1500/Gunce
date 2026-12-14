import { FolderKanban, LayoutGrid, ListChecks, Newspaper, Settings2, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; mobile?: boolean };

export const NAV: NavItem[] = [
  { href: "/panel", label: "Genel bakış", icon: LayoutGrid, mobile: true },
  { href: "/akis", label: "Akış", icon: Newspaper, mobile: true },
  { href: "/projeler", label: "Projeler", icon: FolderKanban, mobile: true },
  { href: "/gorevler", label: "Görevler", icon: ListChecks, mobile: true },
  { href: "/ayarlar", label: "Ayarlar", icon: Settings2 },
];

export function activeNav(pathname: string) {
  return NAV.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));
}
