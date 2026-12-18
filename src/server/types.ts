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

/**
 * Proje aşaması. Sıra = dizideki sıra (veritabanında Milestone.order).
 * Görevleri bitince kendiliğinden tamamlanır (bkz. src/features/projects/progress.ts);
 * doneAt yalnızca ELLE tamamlandıysa yazılır. reopened: "yeniden aç" anı — o andan sonra bir görevi
 * bitene kadar otomatik tamamlanma durur.
 */
export type Milestone = { id: string; title: string; dueDate: string; doneAt?: string; reopened?: string };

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
  startDate: string;
  dueDate: string;
  memberIds: string[];
  /** Projenin bağlı olduğu şube (müdür kapsamı için). Yoksa üyelerinden çıkarılır. */
  branchId?: string;
  milestones: Milestone[];
  updatedAt: string;
};

/** Sunucunun hesaplayıp eklediği ilerleme (saklanmaz; görevlerden — bkz. features/projects/progress.ts) */
export type ProjectWithProgress = Project & {
  /** 0–100; görevi yoksa null ("Henüz görev yok") */
  progress: number | null;
  taskTotal: number;
  taskDone: number;
};

export type TaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
export type Priority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type Task = {
  id: string;
  title: string;
  projectId: string;
  /** Bağlı olduğu proje aşaması (isteğe bağlı) */
  milestoneId?: string;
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
  /** Ortak akışta başkasının raporu: onay durumu çalışana gösterilmez (sunucu gizler) */
  statusHidden?: boolean;
  userId: string;
  createdAt: string;
  content: string;
  projectIds: string[];
  status: ReportStatus;
  attachments: Attachment[];
  comments: Comment[];
  reactions: number;
  /** Beğenenler (sunucu ekler; reactions = likedBy.length). Akışta kalp ve "kim beğendi" için. */
  likedBy?: string[];
};

export type NotificationType = "COMMENT" | "APPROVED" | "CHANGES" | "TASK" | "REMINDER" | "THANKS" | "SECURITY" | "REQUEST" | "CALENDAR" | "EXPENSE" | "HANDBOOK" | "LEAVE" | "GOAL" | "SURVEY";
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
  | "masam"
  | "takvim"
  | "harcamalar"
  | "elkitabi"
  | "izinler"
  | "hedefler"
  | "anketler";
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
  /** Sessiz saatler: alıcı mesai dışındaydı, bildirimi mesai başına bekletildi */
  quiet?: boolean;
  /** Acil: mesai dışında olsa da hemen bildirildi */
  urgent?: boolean;
  /** Sabah iletilmek üzere sıraya alınmış, zamanı gelince iletildi */
  scheduled?: boolean;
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
  /** Bloğu kişinin kendisi değil de patron/müdür eklediyse onun kimliği ("Emre ekledi") */
  addedBy?: string;
};

/* ─── Dosyalar ───────────────────────────────────────────── */
export type FileItem = Attachment & {
  projectId?: string;
  userId: string;
  createdAt: string;
  reportId?: string;
};

/* ─── Mola odası ─────────────────────────────────────────── */
export type GameKey = "balon" | "refleks" | "xox" | "dortbagla" | "kutu";
export type GameScore = { userId: string; game: GameKey; value: number; at: string };
