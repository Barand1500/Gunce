/**
 * Günce — alan modeli (domain types).
 * Prisma şeması (Aşama 1) bu tiplerle birebir uyumlu olacak; sayfalar yalnızca bu tipleri bilir.
 */

export type Role = "OWNER" | "MANAGER" | "EMPLOYEE";

export type Branch = { id: string; name: string; city: string; isActive: boolean };

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  title: string;
  branchId: string;
  /** Seçili hazır avatar (yoksa baş harfler gösterilir) */
  avatar?: string;
  /** Telefon (yalnızca ekip görür) */
  phone?: string;
};

export type ProjectStatus = "PLANNING" | "ACTIVE" | "ON_HOLD" | "DONE";

export type Milestone = { id: string; title: string; dueDate: string; doneAt?: string };

export type Project = {
  id: string;
  name: string;
  client: string;
  description: string;
  /** chart-1 … chart-5 token anahtarı (customColor yoksa kullanılır) */
  color: 1 | 2 | 3 | 4 | 5;
  /** Seçilmiş özel renk: "var(--proj-7)" gibi palet token'ı ya da "#3a7bd5" gibi hex */
  customColor?: string;
  status: ProjectStatus;
  progress: number;
  startDate: string;
  dueDate: string;
  memberIds: string[];
  milestones: Milestone[];
  updatedAt: string;
};

export type TaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
export type Priority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type Task = {
  id: string;
  title: string;
  projectId: string;
  /** Sorumlu kişi (birincil atanan) */
  assigneeId: string;
  /** Ortak görev: tüm atananlar (ilk eleman sorumlu). Yoksa yalnızca assigneeId. */
  assigneeIds?: string[];
  status: TaskStatus;
  priority: Priority;
  dueDate?: string;
  createdAt: string;
  doneAt?: string;
  tags: string[];
  /** Kısa açıklama */
  description?: string;
  /** İlerleme yüzdesi (0–100) — kontrol listesi varsa ondan hesaplanır */
  progress?: number;
  /** Kontrol listesi (alt maddeler) */
  checklist?: TaskCheckItem[];
  /** Görev yorumları */
  comments?: TaskComment[];
  /** Görev ekleri */
  files?: TaskFile[];
  /** Tekrarlayan iş kuralı (serideki her örnekte bulunur; durdurulunca kalkar) */
  recurrence?: Recurrence;
  /** Tekrarlayan serinin kimliği (ilk görevin id'si) */
  seriesId?: string;
};

export type TaskCheckItem = { id: string; text: string; done: boolean };
export type TaskComment = {
  id: string;
  authorId: string;
  text: string;
  /** @bahsedilen kişiler */
  mentions?: string[];
  createdAt: string;
  editedAt?: string;
};
export type TaskFile = {
  id: string;
  name: string;
  size: number;
  kind: AttachmentKind;
  uploaderId: string;
  createdAt: string;
  /** Oturum içi önizleme (blob:) — saklanmaz */
  url?: string;
};
/**
 * Tekrar kuralı. Günler Pzt=0 … Paz=6.
 * daily: çalışma günleri (Ayarlar › Çalışma saatleri) · weekly: seçili günler · monthly: ayın günü ya da son iş günü
 */
export type Recurrence = {
  freq: "daily" | "weekly" | "monthly";
  days?: number[];
  monthDay?: number | "last";
  /** Bu tarihten sonra yeni örnek açılmaz ("YYYY-MM-DD") */
  until?: string;
};

export type AttachmentKind = "IMAGE" | "VIDEO" | "FILE";
export type Attachment = {
  id: string;
  kind: AttachmentKind;
  name: string;
  size: number;
  /** Örnek veride görsel yok; önizleme bu tema ile çizilir */
  preview?: "dashboard" | "mobile" | "code" | "chart";
  url?: string;
  /** Sohbet eki: Dosyalar'a kaydedildi → süresi dolmaz */
  kept?: boolean;
  /** "Bak şuna" ekran kaydı: süresi (saniye) */
  clip?: number;
  /** Ekran kaydının ilk karesi (küçük JPEG, data: adresi) */
  poster?: string;
};

export type ReportStatus = "SUBMITTED" | "APPROVED" | "CHANGES_REQUESTED";

export type Comment = { id: string; authorId: string; body: string; createdAt: string };

export type DailyReport = {
  id: string;
  userId: string;
  createdAt: string;
  content: string;
  projectIds: string[];
  status: ReportStatus;
  attachments: Attachment[];
  comments: Comment[];
  reactions: number;
};

export type NotificationType = "COMMENT" | "APPROVED" | "CHANGES" | "TASK" | "REMINDER" | "THANKS" | "SECURITY";
export type Notification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  href: string;
  createdAt: string;
  read: boolean;
};

export type InsightTone = "positive" | "warning" | "neutral" | "info";
export type Insight = { id: string; tone: InsightTone; icon: string; text: string; href?: string };

/* ─── Avatar ─────────────────────────────────────────────── */
/** Hazır avatar kimliği — bkz. src/components/avatars/presets.ts */
export type AvatarId = string;

/* ─── Canlı durum (kim, hangi ekranda) ───────────────────── */
export type ScreenKey =
  | "panel"
  | "akis"
  | "gorevler"
  | "projeler"
  | "sohbet"
  | "dosyalar"
  | "cizelge"
  | "mola"
  | "canli"
  | "onay"
  | "ekip"
  | "toplanti"
  | "surumler"
  | "ayarlar"
  | "hesabim"
  | "masam";
export type PresenceStatus = "ONLINE" | "IDLE" | "OFFLINE";
export type Presence = {
  userId: string;
  status: PresenceStatus;
  screen: ScreenKey;
  /** "Ödeme ekranı görevine bakıyor", "Balon patlatıyor" gibi kısa açıklama */
  detail: string;
  since: string;
};
export type ActivityEvent = { id: string; userId: string; screen: ScreenKey; detail: string; at: string };

/* ─── Sohbet ─────────────────────────────────────────────── */
export type ChatThread = {
  id: string;
  kind: "DM" | "GROUP";
  /** Grup adı (DM'de karşı tarafın adı kullanılır) */
  name?: string;
  memberIds: string[];
  pinned?: boolean;
  /** Grup simgesi (emoji) ve rengi (GROUP_COLORS anahtarı) */
  emoji?: string;
  color?: string;
};
export type ChatMessage = {
  id: string;
  threadId: string;
  authorId: string;
  body: string;
  createdAt: string;
  attachment?: Attachment;
  /** Okuyan kişi kimlikleri */
  readBy: string[];
};

/* ─── Çizelge (günün zaman blokları) ─────────────────────── */
export type ScheduleKind = "FOCUS" | "MEETING" | "REVIEW" | "BREAK" | "SUPPORT";
export type ScheduleBlock = {
  id: string;
  userId: string;
  kind: ScheduleKind;
  title: string;
  start: string;
  end: string;
  projectId?: string;
};

/* ─── Dosyalar ───────────────────────────────────────────── */
export type FileItem = Attachment & {
  projectId?: string;
  userId: string;
  createdAt: string;
  reportId?: string;
};

/* ─── Mola odası ─────────────────────────────────────────── */
export type GameKey = "balon" | "refleks" | "xox" | "siralama";
export type GameScore = { userId: string; game: GameKey; value: number; at: string };
