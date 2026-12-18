import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  FolderOpen,
  Gamepad2,
  HandHeart,
  Headphones,
  Layers,
  Mountain,
  Vote,
  NotebookPen,
  RadioTower,
  Rocket,
  Smile,
  Sparkles,
  TreePalm,
  Video,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { ModuleId } from "@/lib/modules";

/**
 * Modüllerin arayüzdeki adı, simgesi ve kısa anlatımı (Ayarlar › Modüller).
 * `also`: kapanınca başka nerede ne değişir — patron sürpriz yaşamasın.
 */
export type ModuleMeta = {
  id: ModuleId;
  label: string;
  icon: LucideIcon;
  line: string;
  also?: string;
  group: "work" | "together" | "helpers";
};

export const MODULES: ModuleMeta[] = [
  { id: "masam", label: "Masam", icon: NotebookPen, group: "work", line: "Herkesin kendine ait notları ve yapılacakları.", also: "Alt+N hızlı not ve saatli hatırlatmalar da kapanır." },
  { id: "takvim", label: "Takvim", icon: CalendarDays, group: "work", line: "Kişisel notlar, şirket etkinlikleri, toplantılar ve maaş günü tek takvimde.", also: "Takvim hatırlatmaları da durur." },
  { id: "cizelge", label: "Çizelge", icon: CalendarRange, group: "work", line: "Kim, ne zaman, neyle meşgul.", also: "Paneldeki ve kenardaki \"sıradaki\" bağlantıları görevlere gider." },
  { id: "onay", label: "Hızlı onay", icon: Layers, group: "work", line: "Raporları sağa kaydırıp onaylamak.", also: "Raporlar yine Akış'ta onaylanır." },
  { id: "dosyalar", label: "Dosyalar", icon: FolderOpen, group: "work", line: "Raporlardan ve projelerden gelen her şey, tek yerde.", also: "Sohbet ekleri kalıcı kaydedilemez, süresi dolunca silinir." },
  { id: "elkitabi", label: "El kitabı", icon: BookOpen, group: "work", line: "Şirketin \"burada işler nasıl yürür\" kitabı. Herkes yazar, önemli sayfalar imzalanır.", also: "Sohbetteki kararlar el kitabına eklenemez, yeni gelen rotası da durur." },
  { id: "harcamalar", label: "Harcamalar", icon: Wallet, group: "work", line: "Şirket kartları, cepten yapılan masraflar ve ay sonu zarfı.", also: "Masraf ve kart limiti bildirimleri de durur." },
  { id: "izinler", label: "İzinler", icon: TreePalm, group: "together", line: "İzin dilekçeleri, kalan günler ve takvimde \"kim yok\".", also: "Takvimdeki \"Kim yok\" katmanı ve izin onayları da kalkar." },
  { id: "hedefler", label: "Hedefler", icon: Mountain, group: "work", line: "Şirketin dönem hedefleri; ilerleme bağlı projelerden ve elle girilen sayılardan gelir.", also: "Projelerdeki hedef etiketi de gizlenir." },
  { id: "anketler", label: "Anketler", icon: Vote, group: "together", line: "Ekibe soru sor; koşullu sorular, isimsiz yanıt ve canlı sonuçlar.", also: "Bekleyen anket hatırlatmaları da durur." },
  { id: "surumler", label: "Sürüm notları", icon: Rocket, group: "work", line: "Biten işler, müşterinin anlayacağı dille." },
  { id: "toplanti", label: "Toplantı", icon: Video, group: "together", line: "Ekran paylaşımı, sesli ve görüntülü görüşme.", also: "Sohbetteki sesli görüşme düğmesi de kalkar." },
  { id: "canli", label: "Canlı takip", icon: RadioTower, group: "together", line: "Şu an kim, hangi ekranda.", also: "Kenardaki çevrimiçi kutusu sohbete götürür." },
  { id: "mola", label: "Mola odası", icon: Gamepad2, group: "together", line: "Küçük oyunlar, kısa bir nefes." },
  { id: "tesekkur", label: "Teşekkür", icon: HandHeart, group: "together", line: "Tek dokunuşla \"eline sağlık\".", also: "Profillerdeki teşekkür kartı ve bildirimleri de gizlenir." },
  { id: "ozet", label: "Özet", icon: Sparkles, group: "helpers", line: "Haftanın hikâyesi, panelde kart kart." },
  { id: "odak", label: "Odak modu", icon: Headphones, group: "helpers", line: "Bildirimleri sustur, ekip seni 🎧 ile görsün." },
  { id: "guni", label: "Güni", icon: Smile, group: "helpers", line: "Soru soran, not alan küçük asistan.", also: "Rehber turu yine Güni'yle anlatılır." },
];

export const MODULE_GROUPS: { id: ModuleMeta["group"]; label: string }[] = [
  { id: "work", label: "Çalışma" },
  { id: "together", label: "Birlikte" },
  { id: "helpers", label: "Küçük yardımcılar" },
];

export const moduleMeta = (id: ModuleId) => MODULES.find((m) => m.id === id)!;
