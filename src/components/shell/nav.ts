import {
  BookOpen,
  CalendarRange,
  FolderKanban,
  FolderOpen,
  Gamepad2,
  Layers,
  Users,
  LayoutGrid,
  Mountain,
  Vote,
  NotebookPen,
  CalendarDays,
  ListChecks,
  MessagesSquare,
  Newspaper,
  RadioTower,
  Rocket,
  Settings2,
  TreePalm,
  UserRound,
  Video,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { type ModuleState, pathOn } from "@/lib/modules";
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
  /** Sayfa açıklaması (üst barda, başlığın altında) */
  desc: string;
  /** Yalnızca bu roller görür */
  roles?: Role[];
  /** Kenar menüde ve başlatıcıda görünmez (profil menüsünden ve aramadan açılır) */
  hidden?: boolean;
  /** Kişiye özel: patron "onun gözünden bak"arken bile görünmez (ör. Masam) */
  personal?: boolean;
  /** Role göre farklı alt başlık (yoksa desc) */
  descFor?: Partial<Record<Role, string>>;
};

export const NAV: NavItem[] = [
  { href: "/panel", desc: "Ekibin bugünü, tek bakışta.", descFor: { MANAGER: "Şubenin bugünü, tek bakışta.", EMPLOYEE: "Senin bugünün, tek bakışta." }, label: "Genel bakış", short: "Panel", icon: LayoutGrid, screen: "panel", group: "work", mobile: true },
  { href: "/masam", desc: "Senin köşen. Notların ve yapılacakların.", label: "Masam", icon: NotebookPen, screen: "masam", group: "work", personal: true },
  { href: "/takvim", desc: "Senin ve şirketin takvimi. Notlar, toplantılar, maaş günü.", label: "Takvim", icon: CalendarDays, screen: "takvim", group: "work" },
  { href: "/akis", desc: "Ekibin günü, tek ekranda.", label: "Akış", icon: Newspaper, screen: "akis", group: "work", mobile: true },
  { href: "/gorevler", desc: "Kartları sürükle, durum kendiliğinden değişsin.", label: "Görevler", icon: ListChecks, screen: "gorevler", group: "work", mobile: true },
  { href: "/projeler", desc: "Her proje, baştan sona bir hikâye.", label: "Projeler", icon: FolderKanban, screen: "projeler", group: "work" },
  { href: "/hedefler", desc: "Nereye tırmanıyoruz, ne kadar kaldı?", label: "Hedefler", icon: Mountain, screen: "hedefler", group: "work" },
  { href: "/cizelge", desc: "Kim, ne zaman, neyle meşgul.", label: "Çizelge", icon: CalendarRange, screen: "cizelge", group: "work" },
  { href: "/onay", desc: "Sağa onay, sola düzeltme. Bu kadar.", label: "Hızlı onay", short: "Onay", icon: Layers, screen: "onay", group: "work", roles: ["OWNER", "MANAGER"], hidden: true },
  { href: "/sohbet", desc: "Kısa yaz, hızlı çöz.", label: "Sohbet", icon: MessagesSquare, screen: "sohbet", group: "team", mobile: true },
  { href: "/toplanti", desc: "Ekranını paylaş, sesini aç, birlikte çöz.", label: "Toplantı", icon: Video, screen: "toplanti", group: "team" },
  { href: "/ekip", desc: "Her gün, bir iz. Kim ne kadar iz bıraktı?", label: "Ekip", icon: Users, screen: "ekip", group: "team" },
  { href: "/izinler", desc: "Dilekçeni yaz, kalan günlerini gör.", descFor: { OWNER: "Kim ne zaman yok, kimin dilekçesi bekliyor.", MANAGER: "Şubende kim ne zaman yok, kimin dilekçesi bekliyor." }, label: "İzinler", icon: TreePalm, screen: "izinler", group: "team" },
  { href: "/anketler", desc: "Sor, dinle, birlikte karar ver.", descFor: { EMPLOYEE: "Sana sorulanlar ve sonuçları." }, label: "Anketler", icon: Vote, screen: "anketler", group: "team" },
  { href: "/canli", desc: "Şu an kim, hangi ekranda?", label: "Canlı takip", short: "Canlı", icon: RadioTower, screen: "canli", group: "team", roles: ["OWNER", "MANAGER"] },
  { href: "/mola", desc: "Biraz nefes al.", label: "Mola odası", short: "Mola", icon: Gamepad2, screen: "mola", group: "team" },
  { href: "/dosyalar", desc: "Raporlardan ve projelerden gelen her şey, tek yerde.", label: "Dosyalar", icon: FolderOpen, screen: "dosyalar", group: "archive" },
  { href: "/el-kitabi", desc: "Burada işler nasıl yürür? Herkes yazar, herkes okur.", label: "El kitabı", icon: BookOpen, screen: "elkitabi", group: "archive" },
  { href: "/harcamalar", desc: "Şirket kartları, cepten masraflar ve ay sonu zarfı.", descFor: { EMPLOYEE: "Kartın, masrafların ve fişlerin." }, label: "Harcamalar", icon: Wallet, screen: "harcamalar", group: "archive" },
  { href: "/surumler", desc: "Biten işler, müşterinin anlayacağı dille.", label: "Sürüm notları", short: "Sürümler", icon: Rocket, screen: "surumler", group: "archive" },
  { href: "/ayarlar", desc: "Günce'nin ayarları. Yalnızca patron görür.", label: "Ayarlar", icon: Settings2, screen: "ayarlar", group: "system", roles: ["OWNER"] },
  { href: "/hesabim", desc: "Sen, şifren ve cihazların.", label: "Hesabım", icon: UserRound, screen: "hesabim", group: "system", hidden: true },
];

export const NAV_GROUPS: { id: NavItem["group"]; label: string }[] = [
  { id: "work", label: "Çalışma" },
  { id: "team", label: "Birlikte" },
  { id: "archive", label: "Arşiv" },
  { id: "system", label: "" },
];

/** Sayfanın alt başlığı, bakanın rolüne göre */
export function descOf(item: { desc: string; descFor?: Partial<Record<Role, string>> }, role: Role) {
  return item.descFor?.[role] ?? item.desc;
}

/**
 * viewOnly: bakış modu — kişiye özel sayfalar (Masam) listelenmez
 * modules: şirkette kapalı modüllerin sayfaları listelenmez (Ayarlar › Modüller)
 */
export function navFor(role: Role, opts?: { viewOnly?: boolean; modules?: ModuleState | null }) {
  return NAV.filter(
    (n) =>
      !n.hidden &&
      (!n.roles || n.roles.includes(role)) &&
      !(opts?.viewOnly && n.personal) &&
      (!opts?.modules || pathOn(opts.modules, n.href)),
  );
}

export function activeNav(pathname: string) {
  return NAV.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));
}

/** Canlı takipte ekran adı/ikonu */
export const SCREENS: Record<ScreenKey, { label: string; icon: LucideIcon; href: string }> = Object.fromEntries(
  NAV.map((n) => [n.screen, { label: n.label, icon: n.icon, href: n.href }]),
) as Record<ScreenKey, { label: string; icon: LucideIcon; href: string }>;
