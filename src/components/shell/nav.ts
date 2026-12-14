import {
  CalendarRange,
  FolderKanban,
  FolderOpen,
  Gamepad2,
  Layers,
  Users,
  LayoutGrid,
  ListChecks,
  MessagesSquare,
  Newspaper,
  RadioTower,
  Settings2,
  type LucideIcon,
} from "lucide-react";
import type { Role, ScreenKey } from "@/server/types";

export type NavItem = {
  href: string;
  label: string;
  /** Kısa ad (mobil menü) */
  short?: string;
  icon: LucideIcon;
  screen: ScreenKey;
  group: "work" | "team" | "archive" | "system";
  /** Mobil alt menüde doğrudan görünsün */
  mobile?: boolean;
  /** Yalnızca bu roller görür */
  roles?: Role[];
};

export const NAV: NavItem[] = [
  { href: "/panel", label: "Genel bakış", short: "Panel", icon: LayoutGrid, screen: "panel", group: "work", mobile: true },
  { href: "/akis", label: "Akış", icon: Newspaper, screen: "akis", group: "work", mobile: true },
  { href: "/gorevler", label: "Görevler", icon: ListChecks, screen: "gorevler", group: "work", mobile: true },
  { href: "/projeler", label: "Projeler", icon: FolderKanban, screen: "projeler", group: "work" },
  { href: "/cizelge", label: "Çizelge", icon: CalendarRange, screen: "cizelge", group: "work" },
  { href: "/onay", label: "Hızlı onay", short: "Onay", icon: Layers, screen: "onay", group: "work", roles: ["OWNER", "MANAGER"] },
  { href: "/sohbet", label: "Sohbet", icon: MessagesSquare, screen: "sohbet", group: "team", mobile: true },
  { href: "/ekip", label: "Ekip", icon: Users, screen: "ekip", group: "team" },
  { href: "/canli", label: "Canlı takip", short: "Canlı", icon: RadioTower, screen: "canli", group: "team", roles: ["OWNER", "MANAGER"] },
  { href: "/mola", label: "Mola odası", short: "Mola", icon: Gamepad2, screen: "mola", group: "team" },
  { href: "/dosyalar", label: "Dosyalar", icon: FolderOpen, screen: "dosyalar", group: "archive" },
  { href: "/ayarlar", label: "Ayarlar", icon: Settings2, screen: "ayarlar", group: "system" },
];

export const NAV_GROUPS: { id: NavItem["group"]; label: string }[] = [
  { id: "work", label: "Çalışma" },
  { id: "team", label: "Ekip" },
  { id: "archive", label: "Arşiv" },
  { id: "system", label: "" },
];

export function navFor(role: Role) {
  return NAV.filter((n) => !n.roles || n.roles.includes(role));
}

export function activeNav(pathname: string) {
  return NAV.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));
}

/** Canlı takipte ekran adı/ikonu */
export const SCREENS: Record<ScreenKey, { label: string; icon: LucideIcon; href: string }> = Object.fromEntries(
  NAV.map((n) => [n.screen, { label: n.label, icon: n.icon, href: n.href }]),
) as Record<ScreenKey, { label: string; icon: LucideIcon; href: string }>;
