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
};

export type ProjectStatus = "PLANNING" | "ACTIVE" | "ON_HOLD" | "DONE";

export type Milestone = { id: string; title: string; dueDate: string; doneAt?: string };

export type Project = {
  id: string;
  name: string;
  client: string;
  description: string;
  /** chart-1 … chart-5 token anahtarı */
  color: 1 | 2 | 3 | 4 | 5;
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
  assigneeId: string;
  status: TaskStatus;
  priority: Priority;
  dueDate?: string;
  createdAt: string;
  doneAt?: string;
  tags: string[];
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

export type NotificationType = "COMMENT" | "APPROVED" | "CHANGES" | "TASK" | "REMINDER";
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
