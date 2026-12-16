/**
 * Takvim — ortak tipler (sunucu ve tarayıcı).
 *
 * Takvimde iki tür kayıt var:
 *  • Saklanan kayıtlar (CalEvent): kişinin kendi notları, patronun/müdürün eklediği şirket etkinlikleri,
 *    ileri tarihli toplantılar. Sunucuda tutulur (src/features/calendar/server.ts).
 *  • Kendiliğinden gelenler (CalItem, auto): görev teslimleri, proje aşamaları, bugünün çizelge toplantıları,
 *    maaş günü, resmî tatiller. Saklanmaz; her açılışta veriden üretilir, değiştirilemez.
 *
 * Tarih biçimi: tüm gün kayıtlarında "YYYY-MM-DD" (saat dilimi kaymasın), saatli kayıtlarda tam ISO.
 */

/** NOTE: yapışkan not (kişiye özel) · EVENT: etkinlik · MEETING: toplantı (katılanların takvimine düşer) */
export type CalKind = "NOTE" | "EVENT" | "MEETING";

/** SELF: yalnızca yazan görür (patron dahil kimse göremez) · ALL: herkes · BRANCH: bir şube · PEOPLE: seçilen kişiler */
export type Audience = "SELF" | "ALL" | "BRANCH" | "PEOPLE";

/** Renk token'ları: notlar yapışkan kâğıt renkleri, etkinlikler grafik renkleri */
export const NOTE_COLORS = ["sticky-1", "sticky-2", "sticky-3", "sticky-4"] as const;
export const EVENT_COLORS = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;
export type CalColor = (typeof NOTE_COLORS)[number] | (typeof EVENT_COLORS)[number];
export const ALL_COLORS: readonly CalColor[] = [...NOTE_COLORS, ...EVENT_COLORS];

export type CalEvent = {
  id: string;
  kind: CalKind;
  audience: Audience;
  /** audience = BRANCH */
  branchId?: string;
  /** audience = PEOPLE (yazan kendisi ayrıca görür) */
  peopleIds?: string[];
  createdById: string;
  title: string;
  note?: string;
  /** Tüm gün: "YYYY-MM-DD"; saatli: ISO */
  start: string;
  /** Birden çok gün süren / saat aralığı olan kayıtlar (yoksa tek an / tek gün) */
  end?: string;
  allDay: boolean;
  color: CalColor;
  /** Hatırlatma anı (ISO) */
  remindAt?: string;
  /** Hatırlatması gönderilen kişiler (tekrar gönderilmez) */
  remindedFor?: string[];
  createdAt: string;
  updatedAt: string;
};

/** Takvim katmanları (üstteki çipler) */
export type LayerId = "personal" | "desk" | "company" | "meetings" | "tasks" | "away" | "payday" | "holidays";

export const LAYERS: { id: LayerId; label: string; color: string; hint: string }[] = [
  { id: "personal", label: "Notlarım", color: "var(--sticky-1)", hint: "Yalnızca sen görürsün" },
  { id: "desk", label: "Masam", color: "var(--primary)", hint: "Masam'daki tarihli işlerin · yalnızca sen görürsün" },
  { id: "company", label: "Şirket", color: "var(--chart-1)", hint: "Patronun ve müdürün ekledikleri" },
  { id: "meetings", label: "Toplantılar", color: "var(--info)", hint: "Davet edildiğin toplantılar" },
  { id: "tasks", label: "Görevler", color: "var(--chart-4)", hint: "Teslim günleri ve proje aşamaları" },
  { id: "away", label: "Kim yok", color: "var(--chart-5)", hint: "İzinli arkadaşların · yalnızca \"izinde\" görünür" },
  { id: "payday", label: "Maaş", color: "var(--success)", hint: "Yalnızca gün; tutar asla görünmez" },
  { id: "holidays", label: "Tatiller", color: "var(--warning)", hint: "Resmî tatiller ve arifeler" },
];

/** Ekranda gösterilen tek tip kayıt: saklanan ya da kendiliğinden gelen */
export type CalItem = {
  id: string;
  layer: LayerId;
  title: string;
  note?: string;
  /** "YYYY-MM-DD" */
  day: string;
  /** Çok günlü kayıtlarda son gün ("YYYY-MM-DD"); yoksa day */
  endDay: string;
  /** Saatli kayıtlarda "HH:MM" */
  time?: string;
  endTime?: string;
  /** CSS rengi (var(--…)) */
  color: string;
  /** Saklanan kayıt (düzenlenebilir olabilir) */
  event?: CalEvent;
  /** Tıklayınca gidilecek yer (görev, proje, toplantı…) */
  href?: string;
  /** Kim ekledi (şirket kayıtlarında gösterilir) */
  by?: string;
  /** Kısa simge (emoji) */
  icon?: string;
  /** Kendiliğinden geldi: değiştirilemez */
  auto?: boolean;
};

/** Kayıt kaydetme isteği (Server Action girdisi) */
export type EventInput = {
  id?: string;
  kind: CalKind;
  audience: Audience;
  branchId?: string;
  peopleIds?: string[];
  title: string;
  note?: string;
  start: string;
  end?: string;
  allDay: boolean;
  color: CalColor;
  remindAt?: string | null;
};
