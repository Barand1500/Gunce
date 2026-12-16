import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import {
  counts,
  formatTL,
  monthLabel,
  shortDay,
  STATUS_LABEL,
  type Category,
  type CompanyCard,
  type ExpenseView,
} from "./types";

/*
 * Ay sonu zarfı PDF'i:
 *   1. Kapak — ay, kapsam (tüm kartlar / tek kart / tek kişi), toplam, kategori ve kart dağılımı
 *   2. Tarih sırasıyla harcama tablosu (sayfaya sığmazsa başlık tekrarlanarak sürer)
 *   3. Fiş fotoğrafları, her sayfaya bir fiş
 * Türkçe harfler gömülü yazı tipiyle (Geist, OFL) birebir çıkar. Geist'te ₺ işareti olmadığı için tutarlar "TL".
 */

const A4: [number, number] = [595.28, 841.89];
const M = 48;

// Belgenin renkleri (uygulama paletinin karşılıkları: terrakota, kum, mürekkep)
const INK = rgb(0.17, 0.14, 0.13);
const SOFT = rgb(0.45, 0.4, 0.36);
const LINE = rgb(0.88, 0.84, 0.78);
const ACCENT = rgb(0.76, 0.34, 0.23);
const PAPER = rgb(0.98, 0.96, 0.92);
const BAR = [
  rgb(0.76, 0.34, 0.23),
  rgb(0.25, 0.49, 0.55),
  rgb(0.31, 0.54, 0.36),
  rgb(0.54, 0.42, 0.62),
  rgb(0.85, 0.73, 0.55),
  rgb(0.55, 0.5, 0.46),
];

let fontCache: Promise<{ regular: Buffer; semi: Buffer; bold: Buffer }> | null = null;
function fontBytes() {
  const dir = path.join(process.cwd(), "assets", "fonts");
  return (fontCache ??= Promise.all([
    readFile(path.join(dir, "Geist-Regular.ttf")),
    readFile(path.join(dir, "Geist-SemiBold.ttf")),
    readFile(path.join(dir, "Geist-Bold.ttf")),
  ]).then(([regular, semi, bold]) => ({ regular, semi, bold })));
}

export type EnvelopeInput = {
  month: string;
  scope: string;
  closedText?: string;
  generatedBy: string;
  expenses: ExpenseView[];
  names: Record<string, string>;
  cards: CompanyCard[];
  categories: Category[];
  /** Fiş görselini getirir (yetki denetimi çağıranda) */
  receipt: (expenseId: string) => Promise<{ mime: string; data: Buffer } | null>;
};

export async function buildEnvelopePdf(input: EnvelopeInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const bytes = await fontBytes();
  const [regular, semi, bold] = await Promise.all([
    doc.embedFont(bytes.regular, { subset: true }),
    doc.embedFont(bytes.semi, { subset: true }),
    doc.embedFont(bytes.bold, { subset: true }),
  ]);
  doc.setTitle(`Ay sonu zarfı · ${monthLabel(input.month)}`);
  doc.setAuthor("Günce");
  doc.setLanguage("tr-TR");
  doc.setCreator("Günce · Harcamalar");

  const listed = input.expenses
    .filter((e) => e.status !== "REJECTED")
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const counted = listed.filter(counts);
  const total = counted.reduce((s, e) => s + e.amount, 0);
  const pending = listed.filter((e) => !counts(e));
  const missing = counted.filter((e) => !e.receipt).length;
  const cat = (id: string) => input.categories.find((c) => c.id === id)?.label ?? id;
  const card = (id?: string) => input.cards.find((c) => c.id === id);
  const name = (id: string) => input.names[id] ?? "—";

  const fit = (t: string, f: PDFFont, size: number, max: number) => {
    if (f.widthOfTextAtSize(t, size) <= max) return t;
    let s = t;
    while (s.length > 1 && f.widthOfTextAtSize(s + "…", size) > max) s = s.slice(0, -1);
    return s + "…";
  };
  const right = (p: PDFPage, t: string, xRight: number, y: number, f: PDFFont, size: number, color = INK) =>
    p.drawText(t, { x: xRight - f.widthOfTextAtSize(t, size), y, size, font: f, color });

  /* ─── 1. Kapak ─── */
  const cover = doc.addPage(A4);
  const [W, H] = A4;
  cover.drawRectangle({ x: 0, y: 0, width: W, height: H, color: PAPER });
  // Zarf kapağı: üstte üçgen kapak çizgisi
  cover.drawLine({ start: { x: 0, y: H - 10 }, end: { x: W / 2, y: H - 190 }, thickness: 1, color: LINE });
  cover.drawLine({ start: { x: W, y: H - 10 }, end: { x: W / 2, y: H - 190 }, thickness: 1, color: LINE });
  cover.drawCircle({ x: W / 2, y: H - 190, size: 22, color: input.closedText ? ACCENT : LINE });
  cover.drawText(input.closedText ? "KAPALI" : "TASLAK", {
    x: W / 2 - semi.widthOfTextAtSize(input.closedText ? "KAPALI" : "TASLAK", 7) / 2,
    y: H - 193,
    size: 7,
    font: semi,
    color: rgb(1, 0.97, 0.94),
  });

  let y = H - 260;
  cover.drawText("AY SONU ZARFI", { x: M, y, size: 9, font: semi, color: ACCENT });
  y -= 40;
  cover.drawText(monthLabel(input.month), { x: M, y, size: 34, font: bold, color: INK });
  y -= 22;
  cover.drawText(fit(input.scope, regular, 12, W - 2 * M), { x: M, y, size: 12, font: regular, color: SOFT });
  y -= 54;
  cover.drawText("Toplam", { x: M, y: y + 30, size: 10, font: regular, color: SOFT });
  cover.drawText(formatTL(total), { x: M, y, size: 28, font: bold, color: INK });
  const facts = [
    `${counted.length} harcama`,
    missing ? `${missing} fiş eksik` : "Fişler tam",
    ...(pending.length ? [`${pending.length} masraf onay bekliyor (toplama girmedi)`] : []),
  ];
  y -= 22;
  cover.drawText(facts.join("  ·  "), { x: M, y, size: 10, font: regular, color: missing ? ACCENT : SOFT });

  // Kategori dağılımı
  y -= 44;
  cover.drawText("Kategoriler", { x: M, y, size: 11, font: semi, color: INK });
  y -= 18;
  const byCat = new Map<string, number>();
  for (const e of counted) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const barW = W - 2 * M - 200;
  cats.forEach(([id, sum], i) => {
    cover.drawText(fit(cat(id), regular, 10, 100), { x: M, y, size: 10, font: regular, color: INK });
    cover.drawRectangle({ x: M + 104, y: y - 1, width: barW, height: 8, color: LINE });
    cover.drawRectangle({
      x: M + 104,
      y: y - 1,
      width: Math.max(2, (barW * sum) / Math.max(1, total)),
      height: 8,
      color: BAR[i % BAR.length],
    });
    right(cover, formatTL(sum), W - M, y, semi, 10);
    y -= 18;
  });
  if (!cats.length) {
    cover.drawText("Bu ay harcama yok.", { x: M, y, size: 10, font: regular, color: SOFT });
    y -= 18;
  }

  // Kart / cepten dağılımı
  y -= 18;
  cover.drawText("Kartlar ve cepten", { x: M, y, size: 11, font: semi, color: INK });
  y -= 18;
  const bySrc = new Map<string, number>();
  for (const e of counted) {
    const k = e.kind === "CARD" ? (e.cardId ?? "?") : "POCKET";
    bySrc.set(k, (bySrc.get(k) ?? 0) + e.amount);
  }
  for (const [k, sum] of [...bySrc.entries()].sort((a, b) => b[1] - a[1])) {
    const c = card(k);
    const label =
      k === "POCKET" ? "Cepten masraflar" : c ? `${c.name}  •••• ${c.last4}  ·  ${name(c.holderId)}` : "Kart";
    cover.drawText(fit(label, regular, 10, W - 2 * M - 110), { x: M, y, size: 10, font: regular, color: INK });
    right(cover, formatTL(sum), W - M, y, semi, 10);
    y -= 18;
  }

  // Alt bilgi
  const stamp = new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Istanbul",
  }).format(new Date());
  cover.drawText(input.closedText ?? "Ay henüz kapanmadı: bu belge taslaktır.", {
    x: M,
    y: 70,
    size: 9,
    font: regular,
    color: SOFT,
  });
  cover.drawText(`${stamp} · ${input.generatedBy} indirdi`, { x: M, y: 56, size: 9, font: regular, color: SOFT });

  /* ─── 2. Tablo ─── */
  const cols = [
    { t: "Tarih", w: 40 },
    { t: "Kişi", w: 76 },
    { t: "Kart / tür", w: 100 },
    { t: "Nereden", w: 116 },
    { t: "Kategori", w: 54 },
    { t: "Durum", w: 52 },
    { t: "Tutar", w: 61, right: true },
  ];
  let page: PDFPage | null = null;
  const header = () => {
    page = doc.addPage(A4);
    y = H - M;
    page.drawText(`${monthLabel(input.month)} · harcamalar`, { x: M, y, size: 13, font: semi, color: INK });
    y -= 26;
    let x = M;
    for (const c of cols) {
      if (c.right) right(page, c.t, x + c.w, y, semi, 8, SOFT);
      else page.drawText(c.t.toLocaleUpperCase("tr"), { x, y, size: 7.5, font: semi, color: SOFT });
      x += c.w;
    }
    y -= 8;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.8, color: INK });
    y -= 15;
  };
  header();
  for (const e of listed) {
    if (y < M + 40) header();
    const p = page!;
    const c = card(e.cardId);
    const cells = [
      shortDay(e.date),
      name(e.userId),
      e.kind === "CARD" ? (c ? `${c.name} ••${c.last4}` : "Kart") : "Cepten",
      e.merchant + (e.receipt ? "" : "  (fiş yok)"),
      cat(e.category),
      STATUS_LABEL[e.status],
      formatTL(e.amount),
    ];
    let x = M;
    cells.forEach((t, i) => {
      const col = cols[i];
      const f = i === 6 ? semi : regular;
      const color = i === 3 && !e.receipt ? ACCENT : !counts(e) ? SOFT : INK;
      if (col.right) right(p, t, x + col.w, y, f, 8.5, color);
      else p.drawText(fit(t, f, 8.5, col.w - 6), { x, y, size: 8.5, font: f, color });
      x += col.w;
    });
    y -= 6;
    p.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.4, color: LINE });
    y -= 13;
  }
  if (!listed.length) page!.drawText("Bu ay harcama yok.", { x: M, y, size: 10, font: regular, color: SOFT });
  else {
    if (y < M + 40) header();
    y -= 4;
    page!.drawText("Toplam", { x: M, y, size: 10, font: semi, color: INK });
    right(page!, formatTL(total), W - M, y, bold, 11);
    if (pending.length) {
      y -= 16;
      page!.drawText("Onay bekleyen masraflar listede görünür ama toplama girmez.", {
        x: M,
        y,
        size: 8,
        font: regular,
        color: SOFT,
      });
    }
  }

  /* ─── 3. Fişler ─── */
  for (const e of listed.filter((x) => x.receipt)) {
    const r = await input.receipt(e.id).catch(() => null);
    if (!r) continue;
    let img: PDFImage;
    try {
      img = r.mime === "image/png" ? await doc.embedPng(r.data) : await doc.embedJpg(r.data);
    } catch {
      continue;
    }
    const p = doc.addPage(A4);
    p.drawText(fit(`${shortDay(e.date)} · ${e.merchant}`, semi, 13, W - 2 * M - 120), {
      x: M,
      y: H - M,
      size: 13,
      font: semi,
      color: INK,
    });
    right(p, formatTL(e.amount), W - M, H - M, bold, 13);
    p.drawText(fit(`${name(e.userId)} · ${cat(e.category)}${e.note ? ` · ${e.note}` : ""}`, regular, 9, W - 2 * M), {
      x: M,
      y: H - M - 16,
      size: 9,
      font: regular,
      color: SOFT,
    });
    const maxW = W - 2 * M;
    const maxH = H - 2 * M - 50;
    const s = Math.min(maxW / img.width, maxH / img.height, 2);
    const w = img.width * s;
    const h = img.height * s;
    p.drawImage(img, { x: (W - w) / 2, y: M + (maxH - h) / 2, width: w, height: h });
  }

  // Sayfa numaraları
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const t = `Sayfa ${i + 1} / ${pages.length}`;
    right(p, t, W - M, 28, regular, 8, SOFT);
  });

  return doc.save();
}
