import type { Draft, DraftLine } from "@/features/day-close/generate";
import type { Todo } from "@/features/desk/store";
import { dayKey } from "@/features/schedule/time";
import type { ChatMessage } from "@/server/types";
import type { AuditEntry } from "@/stores/audit";

/**
 * "Raporu Günce yazsın": rapor defterine kurşun kalemle düşülen taslak.
 *
 * Yalnızca bugün Günce'de gerçekten olanlardan, kurallarla kurulur (yapay zekâ ya da uydurma metin yok):
 * - Günü kapat taslağı (görevler, çizelge, toplantılar) → day-close/generate.ts
 * - İşlem geçmişi: açılan görevler, yorumlar, eklenen dosyalar, tamamlanan aşamalar,
 *   rapor onayları, sürüm notları
 * - Sohbette paylaşılan dosyalar
 * - Masam'da biten yapılacaklar (kişisel: varsayılan olarak taslağa girmez)
 *
 * Taslak asla kendiliğinden gönderilmez; kişi satır satır seçer, düzenler ya da kendisi yazar.
 */

export type DraftSection = "done" | "doing" | "day";
export type DraftSource = "task" | "milestone" | "comment" | "file" | "meeting" | "schedule" | "desk" | "release" | "review";

export type SuggestLine = {
  /** Kalıcı kimlik: seçim bununla hatırlanır */
  id: string;
  section: DraftSection;
  source: DraftSource;
  /** İşaretsiz satır metni ("✓" / "•" rapora yazılırken eklenir) */
  text: string;
  at?: string;
  /** Kişisel kaynak (Masam): varsayılan olarak seçili gelmez */
  personal?: boolean;
};

export type ReportDraft = { lines: SuggestLine[]; projectIds: string[] };

export const SECTION_LABEL: Record<DraftSection, string> = {
  done: "Bitirdiklerim",
  doing: "Üzerinde çalıştıklarım",
  day: "Günüm",
};

const SECTION_ORDER: DraftSection[] = ["done", "doing", "day"];

const strip = (t: string) => t.replace(/^[✓•]\s*/, "");

function fromBase(l: DraftLine, i: number): SuggestLine {
  const id = l.key ?? `base:${i}`;
  switch (l.kind) {
    case "done":
      return { id, section: "done", source: "task", text: strip(l.text), at: l.at };
    case "review":
    case "progress":
    case "started":
      return { id, section: "doing", source: "task", text: strip(l.text), at: l.at };
    case "meeting":
      return { id, section: "day", source: l.key?.startsWith("meet:") ? "meeting" : "schedule", text: strip(l.text), at: l.at };
    default:
      return { id, section: "day", source: "schedule", text: strip(l.text), at: l.at };
  }
}

const detail = (e: AuditEntry, re: RegExp) => e.details.map((d) => re.exec(d)?.[1]).find(Boolean);
const quote = (s: string) => `“${s}”`;
const countWord = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);

export function buildReportDraft({
  base,
  userId,
  nowIso,
  audit,
  chat,
  todos,
}: {
  /** Günü kapat taslağı (bugünkü görevler, çizelge, toplantılar) */
  base: Draft;
  userId: string;
  nowIso: string;
  audit: AuditEntry[];
  chat: ChatMessage[];
  /** Masam yapılacakları (bakış modunda boş verilir) */
  todos: Todo[];
}): ReportDraft {
  const today = dayKey(nowIso);
  const lines = base.lines.map(fromBase);
  const taken = new Set(lines.map((l) => l.id));
  const add = (l: SuggestLine) => {
    if (taken.has(l.id)) return;
    taken.add(l.id);
    lines.push(l);
  };

  // ── İşlem geçmişi: yalnızca benim bugünkü kayıtlarım, eskiden yeniye ──
  const mine = audit.filter((e) => e.actorId === userId && dayKey(e.at) === today).reverse();

  // Aşamalar: tamamlandı → (yeniden açıldıysa) düşer
  const milestones = new Map<string, { title: string; project: string; at: string }>();
  for (const e of mine) {
    if (e.action !== "project.update") continue;
    for (const d of e.details) {
      const done = /^Aşama tamamlandı: (.+)$/.exec(d)?.[1];
      const reopened = /^Aşama yeniden açıldı: (.+)$/.exec(d)?.[1];
      if (done) milestones.set(`${e.entity.id}:${done}`, { title: done, project: e.entity.name, at: e.at });
      if (reopened) milestones.delete(`${e.entity.id}:${reopened}`);
    }
  }
  for (const [k, m] of milestones)
    add({ id: `milestone:${k}`, section: "done", source: "milestone", text: `${quote(m.title)} aşaması tamamlandı (${m.project})`, at: m.at });

  // Sürüm notları
  for (const e of mine.filter((x) => x.action === "release.create"))
    add({ id: `release:${e.entity.id}`, section: "done", source: "release", text: `${e.entity.name} sürüm notu yazıldı`, at: e.at });

  // Açılan görevler (tekrarlayan işin kendiliğinden doğan örnekleri hariç; zaten görev satırı varsa yazılmaz)
  for (const e of mine.filter((x) => x.action === "task.create")) {
    if (e.details.some((d) => d.startsWith("Tekrarlayan işten"))) continue;
    if (taken.has(`task:${e.entity.id}`)) continue;
    const p = detail(e, /^Proje: (.+)$/);
    add({ id: `task-new:${e.entity.id}`, section: "doing", source: "task", text: `Yeni görev açıldı: ${e.entity.name}${p ? ` (${p})` : ""}`, at: e.at });
  }

  // Görevlere yorum ve dosya: görev başına tek satır
  const perTask = new Map<string, { name: string; comments: number; files: number; at: string }>();
  for (const e of mine) {
    if (e.action !== "task.comment" && e.action !== "task.attach") continue;
    const cur = perTask.get(e.entity.id) ?? { name: e.entity.name, comments: 0, files: 0, at: e.at };
    if (e.action === "task.comment") cur.comments++;
    else cur.files++;
    cur.at = e.at;
    perTask.set(e.entity.id, cur);
  }
  for (const [id, t] of perTask) {
    const parts = [
      t.comments ? countWord(t.comments, "yorum yazıldı", "yorum yazıldı") : "",
      t.files ? countWord(t.files, "dosya eklendi", "dosya eklendi") : "",
    ].filter(Boolean);
    add({ id: `task-talk:${id}`, section: "doing", source: t.comments ? "comment" : "file", text: `${t.name}: ${parts.join(", ")}`, at: t.at });
  }

  // Rapor incelemeleri (yönetici): son karar sayılır
  const decisions = new Map<string, "ok" | "fix" | null>();
  let reportComments = 0;
  let lastReview = "";
  for (const e of mine) {
    if (e.action === "report.approve") decisions.set(e.entity.id, "ok");
    else if (e.action === "report.changes") decisions.set(e.entity.id, "fix");
    else if (e.action === "report.reopen") decisions.set(e.entity.id, null);
    else if (e.action === "report.comment") reportComments++;
    else continue;
    lastReview = e.at;
  }
  const ok = [...decisions.values()].filter((v) => v === "ok").length;
  const fix = [...decisions.values()].filter((v) => v === "fix").length;
  const review = [
    ok ? `${countWord(ok, "bir rapor", "rapor")} onaylandı` : "",
    fix ? `${countWord(fix, "bir rapora", "rapora")} düzeltme istendi` : "",
    reportComments ? `${countWord(reportComments, "bir rapora", "rapora")} yorum yazıldı` : "",
  ].filter(Boolean);
  if (review.length) {
    const text = review.join(", ");
    add({ id: "review:reports", section: "day", source: "review", text: text[0].toUpperCase() + text.slice(1), at: lastReview });
  }

  // Sohbette paylaşılan dosyalar (ekran kayıtları dahil)
  const shared = chat.filter((m) => m.authorId === userId && m.attachment && dayKey(m.createdAt) === today);
  if (shared.length) {
    const names = shared.map((m) => m.attachment!.name);
    const shown = names.slice(0, 2).join(", ") + (names.length > 2 ? ` ve ${names.length - 2} dosya daha` : "");
    add({
      id: "chat:files",
      section: "day",
      source: "file",
      text: shared.length === 1 ? `Sohbette dosya paylaşıldı: ${shown}` : `Sohbette ${shared.length} dosya paylaşıldı: ${shown}`,
      at: shared[shared.length - 1].createdAt,
    });
  }

  // Masam: bugün biten yapılacaklar (kişisel, istenirse eklenir)
  for (const t of todos.filter((x) => x.doneAt && dayKey(x.doneAt) === today))
    add({ id: `desk:${t.id}`, section: "done", source: "desk", text: t.title, at: t.doneAt, personal: true });

  // Sıra: bölüm, sonra saat
  lines.sort(
    (a, b) => SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section) || (a.at ?? "").localeCompare(b.at ?? ""),
  );
  return { lines, projectIds: base.projectIds };
}

/** Seçilen satırlardan rapor metni: birden çok bölüm varsa başlıklarla, yoksa düz madde listesi */
export function draftText(lines: SuggestLine[]) {
  const groups = SECTION_ORDER.map((s) => [s, lines.filter((l) => l.section === s)] as const).filter(([, ls]) => ls.length);
  const bullet = (l: SuggestLine) => `${l.section === "done" ? "✓" : "•"} ${l.text}`;
  if (groups.length <= 1) return lines.map(bullet).join("\n");
  return groups.map(([s, ls]) => [SECTION_LABEL[s], ...ls.map(bullet)].join("\n")).join("\n\n");
}
