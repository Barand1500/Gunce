import type { ModuleId, ModuleState } from "@/lib/modules";
import type { Role } from "@/server/types";
import type { Mood } from "./mascot";

/**
 * Rehber adımları. `desktop` / `mobile` → ışık tutulacak `data-tour` hedefleri.
 * Hedef yoksa (ya da görünmüyorsa) adım ekranın ortasında anlatılır.
 * `only` → yalnızca o cihazda gösterilir; `roles` → yalnızca bu roller görür.
 */
export type TourStep = {
  id: string;
  title: string;
  /** {ad} → kişinin ilk adı */
  text: string;
  /** Mobilde farklı anlatım (yoksa text) */
  mobileText?: string;
  mood: Mood;
  desktop?: string[];
  mobile?: string[];
  only?: "desktop" | "mobile";
  roles?: Role[];
  /** Bu modüllerden en az biri açıksa gösterilir (Ayarlar › Modüller) */
  modules?: ModuleId[];
  /** Ortadaki balonda Ctrl + K tuşlarını göster */
  keys?: string[];
  confetti?: boolean;
};

export const STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Merhaba {ad}! 👋",
    text: "Ben Güni, Günce'nin küçük rehberiyim. Sana birkaç adımda etrafı gezdireyim; bir dakikanı bile almaz.",
    mood: "wave",
  },
  {
    id: "compose",
    title: "Her şey buradan başlar",
    text: "Günün sonunda ne yaptığını birkaç cümleyle yaz. Fotoğraf, dosya, ruh hâli… hepsi tek raporda. Günce'nin kalbi burası.",
    mood: "point",
    desktop: ["compose"],
    mobile: ["fab"],
  },
  {
    id: "akis",
    title: "Akış",
    text: "Ekibin raporları burada akar. Beğen, yorum yap; kimin neyle uğraştığını tek ekranda gör.",
    mood: "point",
    desktop: ["nav-akis"],
    mobile: ["mnav-akis"],
  },
  {
    id: "gorevler",
    title: "Görevler ve projeler",
    text: "Kartları sürükle, durum kendiliğinden değişsin. Kontrol listesi, yorum ve dosyalar kartın içinde; projeler de baştan sona bir hikâye.",
    mood: "happy",
    desktop: ["nav-gorevler", "nav-projeler"],
    mobile: ["mnav-gorevler"],
  },
  {
    id: "cizelge",
    title: "Çizelge",
    text: "Gününü saat saat planla: odak, toplantı, mola. Kim ne zaman meşgul, bir bakışta görünür.",
    mood: "point",
    desktop: ["nav-cizelge"],
    mobile: ["mnav-more"],
    modules: ["cizelge"],
  },
  {
    id: "sohbet",
    title: "Sohbet ve toplantı",
    text: "Kısa yaz, hızlı çöz. Gerekirse tek tıkla toplantı aç; ekranını paylaş, sesini aç, birlikte bakın.",
    mood: "happy",
    desktop: ["nav-sohbet", "nav-toplanti"],
    mobile: ["mnav-sohbet"],
  },
  {
    id: "ekip",
    title: "Ekip",
    text: "Herkesin profili, bıraktığı izler ve aylık ısı haritası burada. Kim ne kadar iz bıraktı, hemen görürsün.",
    mood: "point",
    desktop: ["nav-ekip"],
    mobile: ["mnav-more"],
  },
  {
    id: "lead",
    title: "Hızlı onay ve canlı takip",
    text: "Raporları sağa kaydırıp onayla, sola kaydırıp düzeltme iste. Canlı takipte de kimin şu an hangi ekranda olduğunu gör.",
    mood: "wink",
    desktop: ["nav-onay", "nav-canli"],
    mobile: ["mnav-more"],
    roles: ["OWNER", "MANAGER"],
    modules: ["onay", "canli"],
  },
  {
    id: "search",
    title: "Bir şey mi arıyorsun?",
    text: "Nerede olursan ol, bu iki tuşa bas: sayfalar, projeler, kişiler ve hızlı eylemler tek kutuda.",
    mood: "wink",
    keys: ["Ctrl", "K"],
    only: "desktop",
  },
  {
    id: "bell",
    title: "Bildirimler",
    text: "Onaylar, yorumlar, sana atanan işler… Önemli bir şey olunca zil sana haber verir.",
    mood: "point",
    desktop: ["notifications"],
    mobile: ["notifications"],
  },
  {
    id: "profile",
    title: "Profil menüsü",
    text: "Tüm sayfalar ve hızlı düğmeler burada: odak modu, menü görünümü, avatar. Odaktayken bildirimler susar, ekip seni 🎧 ile görür.",
    mood: "happy",
    desktop: ["profile"],
    mobile: ["profile"],
  },
  {
    id: "widget",
    title: "Küçük pencere",
    text: "Çevrimiçi ekip, saat ve hava, sıradaki işin, mesai… Burada sırayla döner. Üzerine gel, fare tekerleğiyle çevir.",
    mood: "point",
    desktop: ["widget"],
    only: "desktop",
  },
  {
    id: "done",
    title: "Hazırsın! 🎉",
    text: "İstediğin zaman beni profil menüsünden ya da Ctrl + K ile yeniden çağırabilirsin. Kolay gelsin!",
    mobileText: "İstediğin zaman beni sağ üstteki profil menüsünden yeniden çağırabilirsin. Kolay gelsin!",
    mood: "cheer",
    confetti: true,
  },
];

export function stepsFor(role: Role, mobile: boolean, modules?: ModuleState | null) {
  return STEPS.filter(
    (s) =>
      (!s.roles || s.roles.includes(role)) &&
      (!s.only || (s.only === "mobile") === mobile) &&
      (!s.modules || !modules || s.modules.some((m) => modules[m])),
  );
}
