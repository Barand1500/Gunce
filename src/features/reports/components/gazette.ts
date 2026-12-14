import type { Project } from "@/server/types";
import type { MergedReport } from "@/stores/workspace";

/**
 * "Günce Gazetesi" yardımcıları: rapordan başlık/metin ayırma, günün manşeti, sayı no.
 * Hepsi saf fonksiyon — sunucu ve tarayıcıda aynı sonucu verir (hidrasyon uyumlu).
 */

/** İlk cümle başlık, kalanı metin. Kısa raporlar yalnızca başlık olur. */
export function splitArticle(content: string): { title: string; body: string } {
  const text = content.trim();
  const m = text.match(/^(.{12,140}?)([.;!?:])(\s+|$)/);
  if (!m) {
    // Tek uzun cümle: virgülden böl
    const c = text.indexOf(", ");
    if (text.length > 90 && c > 20 && c < 110) return { title: text.slice(0, c), body: cap(text.slice(c + 2)) };
    return { title: text.replace(/[.]$/, ""), body: "" };
  }
  const title = m[1].trim();
  const body = cap(text.slice(m[0].length).trim());
  return { title, body };
}

const cap = (s: string) => (s ? s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1) : s);

/** Manşete en uygun rapor: uzun metin, ek, yorum ve beğeni ağırlıklı */
export function weight(r: MergedReport) {
  return r.content.length + r.attachments.length * 60 + r.comments.length * 25 + r.reactions * 10;
}

/** Yılın kaçıncı günü → gazetenin sayı numarası */
export function issueNo(iso: string) {
  const d = new Date(iso);
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - start) / 86_400_000) + 1;
}

/** Günün manşeti ve spotu — o günün raporlarından kurallı üretilir */
export function dayHeadline(list: MergedReport[], projects: Project[]) {
  const n = list.length;
  const pending = list.filter((r) => r.status === "SUBMITTED").length;
  const changes = list.filter((r) => r.status === "CHANGES_REQUESTED").length;
  const photos = list.reduce((s, r) => s + r.attachments.length, 0);
  const comments = list.reduce((s, r) => s + r.comments.length, 0);

  const tally = new Map<string, number>();
  for (const r of list) for (const id of r.projectIds) tally.set(id, (tally.get(id) ?? 0) + 1);
  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked[0] ? projects.find((p) => p.id === ranked[0][0])?.name : undefined;
  const second = ranked[1] ? projects.find((p) => p.id === ranked[1][0])?.name : undefined;

  let headline: string;
  if (n <= 2) headline = top ? `Sakin bir gün, gündemde ${top}` : `Sessiz bir gün: ${n} rapor`;
  else if (top && second && ranked[0][1] === ranked[1][1]) headline = `${top} ile ${second} başa baş`;
  else if (top) headline = `Ekip ${n} rapor girdi, ${top} gündemin başında`;
  else headline = `Ekip ${n} rapor girdi`;

  const deck = [
    pending ? `${pending} rapor onay bekliyor` : changes ? null : n > 0 ? "Hepsi onaylandı" : null,
    changes ? `${changes} düzeltme istendi` : null,
    photos ? `${photos} fotoğraf` : null,
    comments ? `${comments} okur notu` : null,
  ].filter(Boolean) as string[];

  return { headline, deck };
}
