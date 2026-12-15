import type { Role, User } from "../types";

/**
 * Yetki matrisi — docs/02-roller-ve-yetkiler.md ile birebir.
 * Kontrol HER ZAMAN sunucuda yapılır; arayüzde gizlemek yalnızca kolaylıktır.
 * Saf fonksiyonlar: hem sunucu eylemlerinde hem (bilgi amaçlı) arayüzde kullanılabilir.
 */

type Actor = Pick<User, "id" | "role" | "branchId">;

export type Permission =
  | "panel.company" // Patron paneli (tüm şirket)
  | "panel.branch" // Şube paneli
  | "report.write"
  | "report.review" // yorum / onay / düzeltme isteme
  | "project.manage"
  | "task.assign.others"
  | "user.manage"
  | "branch.manage"
  | "settings.manage" // SMTP, hatırlatma, depolama
  | "files.purge" // toplu dosya temizleme
  | "live.view" // Canlı takip
  | "audit.view"; // İşlem geçmişi

const MATRIX: Record<Permission, Role[]> = {
  "panel.company": ["OWNER"],
  "panel.branch": ["OWNER", "MANAGER"],
  "report.write": ["OWNER", "MANAGER", "EMPLOYEE"],
  "report.review": ["OWNER", "MANAGER"],
  "project.manage": ["OWNER", "MANAGER"],
  "task.assign.others": ["OWNER", "MANAGER"],
  "user.manage": ["OWNER", "MANAGER"],
  "branch.manage": ["OWNER"],
  "settings.manage": ["OWNER"],
  "files.purge": ["OWNER"],
  "live.view": ["OWNER", "MANAGER"],
  "audit.view": ["OWNER"],
};

export function can(actor: Actor, permission: Permission) {
  return MATRIX[permission].includes(actor.role);
}

/** Şube kapsamı: patron her şubeye, müdür yalnızca kendi şubesine dokunabilir. */
export function canInBranch(actor: Actor, permission: Permission, branchId: string) {
  if (!can(actor, permission)) return false;
  return actor.role === "OWNER" || actor.branchId === branchId;
}

/** Kişi ekleme: patron herkesi; müdür yalnızca kendi şubesine ÇALIŞAN ekleyebilir. */
export function canInvite(actor: Actor, target: { role: Role; branchId: string }) {
  if (actor.role === "OWNER") return target.role !== "OWNER";
  if (actor.role === "MANAGER") return target.role === "EMPLOYEE" && target.branchId === actor.branchId;
  return false;
}

/** Başkasının raporunu görme: patron hepsini, müdür şubesini, çalışan yalnızca kendini (akış hariç). */
export function canSeeReportOf(actor: Actor, owner: Pick<User, "id" | "branchId">) {
  if (actor.id === owner.id || actor.role === "OWNER") return true;
  return actor.role === "MANAGER" && actor.branchId === owner.branchId;
}

/**
 * Görünürlük düzeyi (src/server/scope.ts): patron "all", müdür "branch", çalışan "self".
 * Ayrıntılı kurallar docs/02-roller-ve-yetkiler.md › Görünürlük.
 */
export type ScopeLevel = "all" | "branch" | "self";
export function scopeLevel(actor: Pick<User, "role">): ScopeLevel {
  return actor.role === "OWNER" ? "all" : actor.role === "MANAGER" ? "branch" : "self";
}

/**
 * Proje yönetimi (aşama ekleme/sıralama/tamamlama, proje düzenleme):
 * patron her projeyi; müdür kendi şubesinin projesini ya da üyesi olduğu projeyi; çalışan hiçbirini (salt okunur).
 * projectBranch: projenin şubesi (yoksa scope.ts üyelerden çıkarır).
 */
export function canManageProject(
  actor: Actor,
  project: { memberIds: string[]; branchId?: string },
  projectBranch?: string,
) {
  if (!can(actor, "project.manage")) return false;
  if (actor.role === "OWNER") return true;
  return (projectBranch ?? project.branchId) === actor.branchId || project.memberIds.includes(actor.id);
}

/** Görev düzenleme: patron/müdür (kapsamındakileri), çalışan yalnızca kendine atananları. */
export function canEditTask(actor: Actor, task: { assigneeId: string; assigneeIds?: string[] }) {
  if (actor.role !== "EMPLOYEE") return true;
  return task.assigneeId === actor.id || !!task.assigneeIds?.includes(actor.id);
}

export class PermissionError extends Error {
  constructor(message = "Bu işlem için yetkin yok.") {
    super(message);
    this.name = "PermissionError";
  }
}

/** Sunucu eylemlerinde: yetki yoksa hata fırlatır. */
export function assertCan(actor: Actor, permission: Permission) {
  if (!can(actor, permission)) throw new PermissionError();
}
