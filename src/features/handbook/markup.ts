import { foldTr, slugify } from "./types";

/*
 * El kitabının sade yazımı — kendi küçük ayrıştırıcımız (HTML hiç üretilmez, React öğeleri çizilir).
 *
 *   ## Başlık · ### Alt başlık
 *   - madde · 1. numaralı madde
 *   **kalın** · [bağlantı](https://… ya da /iç-adres)
 *   ! Dikkat notu
 *   § Karardan gelen kural (karar:KİMLİK)
 *
 * Boş satır paragrafları ayırır. Her paragraf / başlık / not / kural / liste maddesi bir "birim"dir:
 * "ne değişti" karşılaştırması birim birimdir (sunucu ve tarayıcı aynı sırayı üretir).
 */

export type Inline = { t: "text"; s: string } | { t: "b"; c: Inline[] } | { t: "a"; href: string; c: Inline[] };

export type Item = { text: string; unit: number };

export type Block =
  | { kind: "h2" | "h3"; text: string; id: string; unit: number }
  | { kind: "p" | "note"; text: string; unit: number }
  | { kind: "rule"; text: string; ref?: string; unit: number }
  | { kind: "ul" | "ol"; items: Item[]; start: number };

const RULE_REF = /\s*\(karar:([A-Za-z0-9_-]{1,64})\)\s*$/;

export function parse(body: string): { blocks: Block[]; keys: string[] } {
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  const keys: string[] = [];
  const ids = new Map<string, number>();
  let para: string[] = [];
  let list: Extract<Block, { kind: "ul" | "ol" }> | null = null;

  const unit = (key: string) => {
    keys.push(key);
    return keys.length - 1;
  };
  const flushPara = () => {
    if (!para.length) return;
    const text = para.join(" ").trim();
    para = [];
    if (text) blocks.push({ kind: "p", text, unit: unit(`p:${norm(text)}`) });
  };
  const flushList = () => {
    list = null;
  };
  const headingId = (text: string) => {
    const base = slugify(text) || "baslik";
    const n = (ids.get(base) ?? 0) + 1;
    ids.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) {
      flushPara();
      flushList();
      continue;
    }
    const h = /^(#{1,3})\s+(.+)$/.exec(line);
    if (h) {
      flushPara();
      flushList();
      const text = h[2].trim();
      const kind = h[1].length === 3 ? "h3" : "h2";
      blocks.push({ kind, text, id: headingId(text), unit: unit(`${kind}:${norm(text)}`) });
      continue;
    }
    const ul = /^\s{0,3}[-*•]\s+(.+)$/.exec(line);
    const ol = /^\s{0,3}(\d{1,3})[.)]\s+(.+)$/.exec(line);
    if (ul || ol) {
      flushPara();
      const kind = ul ? "ul" : "ol";
      const text = (ul ? ul[1] : ol![2]).trim();
      const cur = list as Extract<Block, { kind: "ul" | "ol" }> | null;
      if (!cur || cur.kind !== kind) {
        list = { kind, items: [], start: ol ? Math.max(1, Number(ol[1])) : 1 };
        blocks.push(list);
      }
      list!.items.push({ text, unit: unit(`li:${norm(text)}`) });
      continue;
    }
    // Liste maddesinin devamı (girintili satır)
    if (list && /^\s{2,}\S/.test(raw)) {
      const cur = list as Extract<Block, { kind: "ul" | "ol" }>;
      const last = cur.items[cur.items.length - 1];
      last.text = `${last.text} ${line.trim()}`;
      keys[last.unit] = `li:${norm(last.text)}`;
      continue;
    }
    const note = /^!\s+(.+)$/.exec(line);
    if (note) {
      flushPara();
      flushList();
      const text = note[1].trim();
      blocks.push({ kind: "note", text, unit: unit(`note:${norm(text)}`) });
      continue;
    }
    const rule = /^§\s+(.+)$/.exec(line);
    if (rule) {
      flushPara();
      flushList();
      const m = RULE_REF.exec(rule[1]);
      const text = (m ? rule[1].slice(0, m.index) : rule[1]).trim();
      blocks.push({ kind: "rule", text, ref: m?.[1], unit: unit(`rule:${norm(text)}`) });
      continue;
    }
    flushList();
    para.push(line.trim());
  }
  flushPara();
  return { blocks, keys };
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim();

/** Yeni gövdede, eski gövdede olmayan (eklenen ya da değişen) birimlerin sıra numaraları */
export function changedUnits(oldBody: string, newBody: string): { changed: number[]; removed: number } {
  const before = new Map<string, number>();
  for (const k of parse(oldBody).keys) before.set(k, (before.get(k) ?? 0) + 1);
  const changed: number[] = [];
  parse(newBody).keys.forEach((k, i) => {
    const n = before.get(k) ?? 0;
    if (n > 0) before.set(k, n - 1);
    else changed.push(i);
  });
  let left = 0;
  for (const n of before.values()) left += n;
  // Değişen bir paragraf hem "eklenen" hem "çıkan" sayılmasın: çıkanlar, eklenenlerden fazlası kadar
  return { changed, removed: Math.max(0, left - changed.length) };
}

/** Sayfanın başlıkları ("Bu sayfada") */
export function toc(blocks: Block[]) {
  return blocks.flatMap((b) =>
    b.kind === "h2" || b.kind === "h3" ? [{ id: b.id, text: plainInline(b.text), level: b.kind }] : [],
  );
}

/* ─── Satır içi ─────────────────────────────────────────── */

/** Yalnızca http(s) ve iç adresler; javascript:, data: vb. bağlantıya dönüşmez */
export function safeHref(url: string): string | null {
  const u = url.trim();
  if (/^https?:\/\/[^\s<>"]+$/i.test(u)) return u;
  // Ters eğik çizgi yok: tarayıcı "/\site.com"u "//site.com" (başka site) diye okur
  if (/^\/(?![/\\])[^\s<>"\\]*$/.test(u)) return u;
  return null;
}

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let buf = "";
  const push = () => {
    if (buf) out.push({ t: "text", s: buf });
    buf = "";
  };
  let i = 0;
  while (i < s.length) {
    if (s.startsWith("**", i)) {
      const end = s.indexOf("**", i + 2);
      if (end > i + 2) {
        push();
        out.push({ t: "b", c: parseInline(s.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if (s[i] === "[") {
      const mid = s.indexOf("](", i + 1);
      const end = mid > i ? s.indexOf(")", mid + 2) : -1;
      if (mid > i + 1 && end > mid + 2 && !s.slice(i + 1, mid).includes("[")) {
        const href = safeHref(s.slice(mid + 2, end));
        if (href) {
          push();
          out.push({ t: "a", href, c: parseInline(s.slice(i + 1, mid)) });
          i = end + 1;
          continue;
        }
      }
    }
    buf += s[i];
    i++;
  }
  push();
  return out;
}

/** İşaretlerden arınmış düz metin (arama, özet) */
const plainNodes = (c: Inline[]): string => c.map((n) => (n.t === "text" ? n.s : plainNodes(n.c))).join("");

export function plainInline(s: string): string {
  return plainNodes(parseInline(s));
}

export function plainText(body: string): string {
  return parse(body)
    .blocks.map((b) => ("items" in b ? b.items.map((it) => plainInline(it.text)).join(" · ") : plainInline(b.text)))
    .join("\n");
}

/** Aramada eşleşmenin çevresinden kısa bir alıntı */
export function snippet(text: string, query: string, width = 90): string | null {
  const q = foldTr(query.trim());
  if (!q) return null;
  const flat = text.replace(/\n+/g, " · ").replace(/\s+/g, " ");
  const at = foldTr(flat).indexOf(q);
  if (at < 0) return null;
  const start = Math.max(0, at - Math.floor((width - q.length) / 2));
  const end = Math.min(flat.length, start + width);
  return `${start > 0 ? "…" : ""}${flat.slice(start, end).trim()}${end < flat.length ? "…" : ""}`;
}
