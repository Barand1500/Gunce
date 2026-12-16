import {
  BookOpen,
  CalendarClock,
  CreditCard,
  File,
  FileText,
  Folder,
  FolderKanban,
  ListChecks,
  Receipt,
  Rocket,
  Settings,
  TreePalm,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import { dayKey, formatDate, formatTime } from "@/lib/format";
import type { AuditAction, AuditEntityType, AuditEntry } from "@/stores/audit";

/** "Murat Yılmaz görevi güncelledi" — yüklem */
export const VERB: Record<AuditAction, string> = {
  "task.create": "görev ekledi",
  "task.update": "görevi güncelledi",
  "task.delete": "görevi sildi",
  "task.restore": "görevi geri getirdi",
  "task.status": "görevin durumunu değiştirdi",
  "task.assign": "görevi atadı",
  "task.comment": "göreve yorum yazdı",
  "task.checklist": "kontrol listesini güncelledi",
  "task.attach": "göreve dosya ekledi",
  "project.create": "proje açtı",
  "project.update": "projeyi güncelledi",
  "member.create": "ekibe kişi ekledi",
  "member.update": "kişi bilgilerini güncelledi",
  "member.remove": "kişiyi ekipten çıkardı",
  "member.restore": "kişiyi ekibe geri aldı",
  "member.view": "bakış modunu açtı",
  "member.viewEnd": "bakış modunu kapattı",
  "member.twoFactorOn": "iki adımlı girişi açtı",
  "member.twoFactorOff": "iki adımlı girişi kapattı",
  "member.profile": "profilinde arkadaşlarına görünenleri güncelledi",
  "report.create": "rapor gönderdi",
  "report.approve": "raporu onayladı",
  "report.changes": "rapordan düzeltme istedi",
  "report.reopen": "rapor kararını geri aldı",
  "report.comment": "rapora yorum yazdı",
  "schedule.create": "çizelgeye plan ekledi",
  "schedule.update": "planı değiştirdi",
  "schedule.delete": "planı sildi",
  "schedule.restore": "planı geri getirdi",
  "file.upload": "dosya yükledi",
  "file.delete": "dosya sildi",
  "folder.create": "klasör açtı",
  "settings.update": "ayarı değiştirdi",
  "meet.start": "toplantı başlattı",
  "meet.end": "toplantıyı bitirdi",
  "release.create": "sürüm notu yazdı",
  "release.delete": "sürüm notunu sildi",
  "release.restore": "sürüm notunu geri getirdi",
  "release.share": "sürüm notunu sohbete gönderdi",
  "expense.create": "harcama ekledi",
  "expense.update": "harcamayı düzenledi",
  "expense.delete": "harcamayı sildi",
  "expense.approve": "masrafı onayladı",
  "expense.reject": "masrafı geri çevirdi",
  "expense.paid": "masrafı ödendi olarak işaretledi",
  "card.create": "şirket kartı ekledi",
  "card.update": "şirket kartını güncelledi",
  "expense.monthClose": "ayın zarfını kapattı",
  "expense.monthReopen": "ayın zarfını yeniden açtı",
  "handbook.create": "el kitabına sayfa ekledi",
  "handbook.update": "el kitabı sayfasını düzenledi",
  "handbook.restore": "el kitabı sayfasını eski sürümüne döndürdü",
  "handbook.delete": "el kitabı sayfasını kaldırdı",
  "handbook.require": "sayfanın okunma zorunluluğunu değiştirdi",
  "handbook.resign": "sayfanın imzalarını yeniledi",
  "handbook.owner": "sayfanın sorumlusunu değiştirdi",
  "handbook.review": "sayfayı gözden geçirdi",
  "handbook.decision": "bir kararı el kitabına ekledi",
  "handbook.route": "yeni gelen rotasını düzenledi",
  "leave.request": "izin dilekçesi verdi",
  "leave.cancel": "izin dilekçesini geri çekti",
  "leave.approve": "izni onayladı",
  "leave.reject": "izni geri çevirdi",
  "leave.allowance": "yıllık izin hakkını değiştirdi",
};

/** Filtre grupları (klasör, dosya grubuna girer) */
export type AuditGroup =
  "task" | "project" | "member" | "report" | "schedule" | "file" | "settings" | "meet" | "expense" | "handbook" | "leave";
export const GROUP_OF: Record<AuditEntityType, AuditGroup> = {
  task: "task",
  project: "project",
  member: "member",
  report: "report",
  schedule: "schedule",
  file: "file",
  folder: "file",
  settings: "settings",
  meet: "meet",
  release: "project",
  expense: "expense",
  card: "expense",
  handbook: "handbook",
  leave: "leave",
};
export const GROUPS: { id: AuditGroup; label: string }[] = [
  { id: "task", label: "Görev" },
  { id: "project", label: "Proje" },
  { id: "member", label: "Ekip" },
  { id: "report", label: "Rapor" },
  { id: "schedule", label: "Çizelge" },
  { id: "file", label: "Dosya" },
  { id: "settings", label: "Ayar" },
  { id: "meet", label: "Toplantı" },
  { id: "expense", label: "Harcama" },
  { id: "handbook", label: "El kitabı" },
  { id: "leave", label: "İzin" },
];

export const ICON: Record<AuditEntityType, LucideIcon> = {
  task: ListChecks,
  project: FolderKanban,
  member: Users,
  report: FileText,
  schedule: CalendarClock,
  file: File,
  folder: Folder,
  settings: Settings,
  meet: Video,
  release: Rocket,
  expense: Receipt,
  card: CreditCard,
  handbook: BookOpen,
  leave: TreePalm,
};

/** Silme/çıkarma kırmızı, onay yeşil, düzeltme sarı, diğerleri nötr */
export function toneOf(a: AuditAction) {
  if (a.endsWith(".delete") || a === "member.remove") return "text-destructive bg-destructive/10";
  if (
    a === "report.approve" ||
    a === "expense.approve" ||
    a === "expense.paid" ||
    a === "leave.approve" ||
    a.endsWith(".create") ||
    a === "file.upload"
  )
    return "text-success bg-success/10";
  if (a === "report.changes" || a === "expense.reject" || a === "leave.reject") return "text-warning bg-warning/12";
  return "text-primary bg-primary/10";
}

export const sentence = (e: AuditEntry, actor: string) => `${actor} ${VERB[e.action]}`;

export const timeOf = (iso: string) => formatTime(iso);
export const shortDate = (iso: string) =>
  formatDate(iso, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Bugün / Dün / 12 Aralık */
export function dayHeader(iso: string, nowIso: string) {
  const k = dayKey(iso);
  if (k === dayKey(nowIso)) return "Bugün";
  if (k === dayKey(new Date(Date.parse(nowIso) - 86_400_000).toISOString())) return "Dün";
  const sameYear = formatDate(iso, { year: "numeric" }) === formatDate(nowIso, { year: "numeric" });
  return formatDate(
    iso,
    sameYear ? { day: "numeric", month: "long" } : { day: "numeric", month: "long", year: "numeric" },
  );
}

/** Excel'in Türkçe karakterleri doğru açması için BOM'lu CSV */
export function toCsv(entries: AuditEntry[], name: (id: string) => string) {
  const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = entries.map((e) =>
    [
      formatDate(e.at, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      name(e.actorId),
      VERB[e.action],
      e.entity.name,
      e.details.join(" | "),
    ]
      .map(q)
      .join(";"),
  );
  return "﻿" + ["Zaman;Kişi;İşlem;Kayıt;Ayrıntı", ...rows].join("\r\n");
}
