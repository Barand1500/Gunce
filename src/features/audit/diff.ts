import type { AuditAction } from "@/stores/audit";
import { personName } from "@/stores/audit";
import type { ScheduleBlock, Task } from "@/server/types";
import { PRIORITY, TASK_COLUMNS } from "@/features/tasks/constants";

/** İşlem geçmişi için insan okunur fark metinleri (kayıt anında üretilir, düz metin saklanır). */

const TZ = "Europe/Istanbul";
const statusLabel = (s?: string) => TASK_COLUMNS.find((c) => c.id === s)?.label ?? s ?? "—";
const people = (ids?: string[]) => (ids?.length ? ids.map((id) => personName(id).split(" ")[0]).join(", ") : "kimse");
const day = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: TZ }) : "yok";
export const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const cut = (t: string, n = 48) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

const assignees = (t: Partial<Task>) => t.assigneeIds ?? (t.assigneeId ? [t.assigneeId] : undefined);
const same = (a?: string[], b?: string[]) => (a ?? []).join() === (b ?? []).join();

/**
 * Görev düzenlemesinin farkı. Anlamlı bir değişiklik yoksa null.
 * Eylem türü, değişen ana alana göre seçilir (durum > atama > madde > yorum > ek > genel).
 */
export function taskDiff(
  prev: Partial<Task>,
  patch: Partial<Task>,
  projectName: (id: string) => string,
): { action: AuditAction; details: string[] } | null {
  const d: string[] = [];
  const kinds = new Set<AuditAction>();
  const has = (k: keyof Task) => k in patch;

  if (has("title") && patch.title !== prev.title)
    d.push(`Başlık: ${cut(prev.title ?? "—", 30)} → ${cut(patch.title ?? "", 30)}`);
  if (has("status") && patch.status !== prev.status) {
    d.push(`Durum: ${statusLabel(prev.status)} → ${statusLabel(patch.status)}`);
    kinds.add("task.status");
  }
  if ((has("assigneeIds") || has("assigneeId")) && !same(assignees(prev), assignees({ ...prev, ...patch }))) {
    d.push(`Atanan: ${people(assignees(prev))} → ${people(assignees({ ...prev, ...patch }))}`);
    kinds.add("task.assign");
  }
  if (has("priority") && patch.priority !== prev.priority)
    d.push(
      `Öncelik: ${prev.priority ? PRIORITY[prev.priority].label : "—"} → ${patch.priority ? PRIORITY[patch.priority].label : "—"}`,
    );
  if (has("dueDate") && patch.dueDate !== prev.dueDate) d.push(`Teslim: ${day(prev.dueDate)} → ${day(patch.dueDate)}`);
  if (has("projectId") && patch.projectId !== prev.projectId)
    d.push(
      `Proje: ${prev.projectId ? projectName(prev.projectId) : "—"} → ${patch.projectId ? projectName(patch.projectId) : "—"}`,
    );
  if (has("description") && (patch.description ?? "") !== (prev.description ?? "")) d.push("Açıklama güncellendi");

  if (has("checklist")) {
    const a = prev.checklist ?? [];
    const b = patch.checklist ?? [];
    const before = d.length;
    for (const it of b) {
      const old = a.find((x) => x.id === it.id);
      if (!old) d.push(`Madde eklendi: ${cut(it.text, 36)}`);
      else if (old.done !== it.done) d.push(`${it.done ? "Tamamlandı" : "Geri açıldı"}: ${cut(it.text, 36)}`);
      else if (old.text !== it.text) d.push(`Madde: ${cut(old.text, 20)} → ${cut(it.text, 20)}`);
    }
    for (const it of a) if (!b.some((x) => x.id === it.id)) d.push(`Madde silindi: ${cut(it.text, 36)}`);
    if (d.length === before && a.map((x) => x.id).join() !== b.map((x) => x.id).join())
      d.push("Maddelerin sırası değişti");
    if (d.length > before) kinds.add("task.checklist");
  }

  if (has("comments")) {
    const a = prev.comments ?? [];
    const b = patch.comments ?? [];
    const before = d.length;
    for (const c of b) {
      const old = a.find((x) => x.id === c.id);
      if (!old) d.push(`Yorum: “${cut(c.text, 60)}”`);
      else if (old.text !== c.text) d.push(`Yorum düzenlendi: “${cut(c.text, 50)}”`);
    }
    for (const c of a) if (!b.some((x) => x.id === c.id)) d.push("Yorum silindi");
    if (d.length > before) kinds.add("task.comment");
  }

  if (has("files")) {
    const a = prev.files ?? [];
    const b = patch.files ?? [];
    const before = d.length;
    const added = b.filter((f) => !a.some((x) => x.id === f.id));
    const removed = a.filter((f) => !b.some((x) => x.id === f.id));
    if (added.length) d.push(`Ek: ${added.map((f) => cut(f.name, 28)).join(", ")}`);
    if (removed.length) d.push(`Ek kaldırıldı: ${removed.map((f) => cut(f.name, 28)).join(", ")}`);
    if (d.length > before) kinds.add("task.attach");
  }

  if (has("recurrence") && JSON.stringify(patch.recurrence ?? null) !== JSON.stringify(prev.recurrence ?? null))
    d.push(patch.recurrence ? "Tekrar kuralı güncellendi" : "Tekrar durduruldu");

  // İlerleme, maddelerden hesaplanıyorsa ayrıca yazılmaz
  if (has("progress") && !has("checklist") && patch.progress !== prev.progress && patch.progress != null)
    d.push(`İlerleme: %${prev.progress ?? 0} → %${patch.progress}`);

  if (!d.length) return null;
  // Tek tür değiştiyse ve tüm satırlar o türe aitse özel eylem adı; değilse genel "güncelledi"
  const only = kinds.size === 1 ? [...kinds][0] : null;
  const action: AuditAction = only && countFor(d, only) === d.length ? only : "task.update";
  return { action, details: d };
}

/** Yalnızca o türe ait satırlar mı? (tek tür değiştiyse özel eylem adı kullanılır) */
function countFor(d: string[], kind: AuditAction) {
  const re: Partial<Record<AuditAction, RegExp>> = {
    "task.status": /^Durum:/,
    "task.assign": /^Atanan:/,
    "task.checklist": /^(Madde|Tamamlandı|Geri açıldı|Maddelerin)/,
    "task.comment": /^Yorum/,
    "task.attach": /^Ek/,
  };
  return d.filter((x) => re[kind]?.test(x)).length;
}

export const blockTime = (b: Pick<ScheduleBlock, "start" | "end">) => `${clock(b.start)}–${clock(b.end)}`;

export function blockDiff(prev: Partial<ScheduleBlock> | undefined, patch: Partial<ScheduleBlock>) {
  const d: string[] = [];
  if (patch.title && prev?.title && patch.title !== prev.title)
    d.push(`Başlık: ${cut(prev.title, 24)} → ${cut(patch.title, 24)}`);
  if ((patch.start || patch.end) && prev?.start && prev.end) {
    const next = { start: patch.start ?? prev.start, end: patch.end ?? prev.end };
    if (next.start !== prev.start || next.end !== prev.end)
      d.push(`Saat: ${blockTime(prev as ScheduleBlock)} → ${blockTime(next)}`);
  } else if (patch.start && patch.end) d.push(`Saat: ${blockTime(patch as ScheduleBlock)}`);
  if (patch.kind && prev?.kind && patch.kind !== prev.kind) d.push("Tür değişti");
  return d;
}

const DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
export const dayList = (days: number[]) =>
  [...days]
    .sort()
    .map((i) => DAYS[i])
    .join(", ") || "yok";
const onOff = (v: boolean) => (v ? "açık" : "kapalı");

/** Ayar bölümü farkı (şifre gibi gizli değerler asla yazılmaz) */
export function settingsDiff(section: string, prev: Record<string, unknown>, next: Record<string, unknown>): string[] {
  const d: string[] = [];
  const ch = (k: string) => JSON.stringify(prev[k]) !== JSON.stringify(next[k]);
  if (section === "work") {
    if (ch("start") || ch("end")) d.push(`Mesai: ${prev.start}–${prev.end} → ${next.start}–${next.end}`);
    if (ch("lunchStart") || ch("lunchMin"))
      d.push(`Öğle arası: ${prev.lunchStart} (${prev.lunchMin} dk) → ${next.lunchStart} (${next.lunchMin} dk)`);
    if (ch("days")) d.push(`Çalışma günleri: ${dayList(next.days as number[])}`);
    if (ch("exceptions")) {
      const ex = (next.exceptions ?? {}) as Record<string, { start: string; end: string } | undefined>;
      const list = Object.entries(ex)
        .filter(([, h]) => h)
        .map(([k, h]) => `${DAYS[Number(k)]} ${h!.start}–${h!.end}`);
      d.push(list.length ? `Özel günler: ${list.join(", ")}` : "Özel gün saatleri kaldırıldı");
    }
  } else if (section === "storage") {
    if (ch("quotaGb")) d.push(`Kota: ${prev.quotaGb} GB → ${next.quotaGb} GB`);
    if (ch("fileMb")) d.push(`Dosya sınırı: ${prev.fileMb} MB → ${next.fileMb} MB`);
    if (ch("videoMb")) d.push(`Video sınırı: ${prev.videoMb} MB → ${next.videoMb} MB`);
  } else if (section === "smtp") {
    if (ch("host") || ch("port")) d.push(`Sunucu: ${next.host}:${next.port}`);
    if (ch("user")) d.push(`Kullanıcı: ${next.user}`);
    if (ch("from")) d.push(`Gönderen adı: ${next.from}`);
    if (ch("pass")) d.push("SMTP şifresi değiştirildi");
  } else if (section === "reminder") {
    if (ch("on")) d.push(`Hatırlatma ${onOff(!!next.on)}`);
    if (ch("time")) d.push(`Saat: ${prev.time} → ${next.time}`);
    if (ch("days")) d.push(`Günler: ${dayList(next.days as number[])}`);
    if (ch("inApp")) d.push(`Uygulama içi ${onOff(!!next.inApp)}`);
    if (ch("byMail")) d.push(`E-posta ${onOff(!!next.byMail)}`);
  } else if (section === "reports") {
    if (ch("daily")) d.push(`Günlük özet ${onOff(!!next.daily)}`);
    if (ch("weekly")) d.push(`Haftalık özet ${onOff(!!next.weekly)}`);
  }
  return d;
}
