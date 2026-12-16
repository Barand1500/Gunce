import "server-only";
import { cacheLife } from "next/cache";
import { HOLIDAY_COUNTRY, mergeHolidays, type Holiday } from "./holidays";

/*
 * Resmî tatiller — ücretsiz, anahtarsız kaynaklardan sunucuda çekilir.
 *
 *  1. Google'ın herkese açık ülke tatil takvimi (iCalendar). Türkçe adlar, arifelerin yarım gün bilgisi
 *     ve "resmî tatil / kutlama" ayrımı var; tek dosyada ~10 yıl.
 *  2. Olmazsa Nager.Date (date.nager.at) — yıl yıl; arifeleri içermez.
 *  3. İkisi de olmazsa yalnızca elle doğrulanmış liste (holidays.ts).
 *
 * İsteğe hiçbir kişi bilgisi girmez: yalnızca ülke kodu ve yıl. Sonuç önbellekte tutulur ("use cache"):
 * başarılı çekim haftalık, başarısız çekim saatlik yenilenir.
 */

/** Google genel tatil takvimlerinin kimlikleri (ülke → takvim). Listede olmayan ülke Nager'a gider. */
const GOOGLE_CALENDAR: Record<string, string> = {
  TR: "tr.turkish",
  DE: "de.german",
  GB: "en.uk",
  US: "en.usa",
  NL: "nl.dutch",
  AZ: "az.azerbaijan",
};

const TIMEOUT_MS = 6000;
const MAX_BYTES = 1_000_000;

async function getText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: "text/calendar, application/json" } });
    if (!res.ok) return null;
    const text = await res.text();
    return text.length > MAX_BYTES ? null : text;
  } catch {
    return null;
  }
}

/** "Kurban Bayrami Day 2 (kesin değil)" → "Kurban Bayramı" */
function cleanName(s: string) {
  return s
    .replace(/\s*\((?:yarım gün|kesin değil|tentative date)\)/gi, "")
    .replace(/\s+(?:Day\s+\d+|\d+\.\s*Gün)$/i, "")
    .replace(/Bayrami\b/g, "Bayramı")
    .replace(/’/g, "'")
    .replace(/\s+Arifesi$/, " arifesi")
    .trim();
}

/** Aynı güne düşen iki tatil tek kayıtta birleşir ("Kurban Bayramı · Atatürk'ü Anma…") */
function collapse(list: Holiday[]): Holiday[] {
  const byDay = new Map<string, Holiday>();
  for (const h of list) {
    const prev = byDay.get(h.day);
    if (!prev) byDay.set(h.day, { ...h });
    else if (!prev.name.split(" · ").includes(h.name))
      byDay.set(h.day, {
        day: h.day,
        name: `${prev.name} · ${h.name}`,
        half: !!prev.half && !!h.half,
        tentative: !!prev.tentative || !!h.tentative,
      });
  }
  return [...byDay.values()];
}

/** iCalendar metninden resmî tatiller (kutlama günleri atlanır) */
export function parseHolidayIcs(text: string, from: number, to: number): Holiday[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, "");
  const unescape = (v: string) => v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
  const out: Holiday[] = [];
  for (const block of unfolded.split("BEGIN:VEVENT").slice(1)) {
    const field = (name: string) => {
      const m = new RegExp(`^${name}(?:;[^:\\r\\n]*)?:(.*)$`, "m").exec(block);
      return m ? unescape(m[1].trim()) : "";
    };
    const date = /^(\d{4})(\d{2})(\d{2})/.exec(field("DTSTART"));
    if (!date) continue;
    const year = Number(date[1]);
    if (year < from || year > to) continue;
    const summary = field("SUMMARY");
    const desc = field("DESCRIPTION");
    // Google: "Resmi tatil" / "Public holiday" → tatil; "Kutlama" / "Observance" → atlanır
    if (!/^(resmi tatil|public holiday)/i.test(desc)) continue;
    const name = cleanName(summary);
    if (!name) continue;
    out.push({
      day: `${date[1]}-${date[2]}-${date[3]}`,
      name,
      half: /yarım gün|half day/i.test(`${summary} ${desc}`) || undefined,
      tentative: /kesin değil|geçici|tentative/i.test(`${summary} ${desc}`) || undefined,
    });
  }
  return collapse(out);
}

async function fromGoogle(country: string, from: number, to: number): Promise<Holiday[] | null> {
  const id = GOOGLE_CALENDAR[country];
  if (!id) return null;
  const text = await getText(
    `https://calendar.google.com/calendar/ical/${encodeURIComponent(`${id}#holiday@group.v.calendar.google.com`)}/public/basic.ics`,
  );
  if (!text?.includes("BEGIN:VCALENDAR")) return null;
  const list = parseHolidayIcs(text, from, to);
  return list.length ? list : null;
}

type NagerRow = { date: string; localName: string; name: string; global?: boolean; types?: string[] };

async function fromNager(country: string, from: number, to: number): Promise<Holiday[] | null> {
  const years = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const pages = await Promise.all(
    years.map((y) => getText(`https://date.nager.at/api/v3/PublicHolidays/${y}/${encodeURIComponent(country)}`)),
  );
  const out: Holiday[] = [];
  for (const page of pages) {
    if (!page) continue;
    try {
      for (const r of JSON.parse(page) as NagerRow[]) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || r.global === false) continue;
        if (r.types && !r.types.includes("Public")) continue;
        const raw = r.localName || r.name;
        out.push({ day: r.date, name: cleanName(raw), tentative: /tentative/i.test(raw) || undefined });
      }
    } catch {
      // bozuk yanıt: o yıl atlanır
    }
  }
  return out.length ? collapse(out) : null;
}

/** Kaynaktan çekilen ham liste (önbellekli). `year`: içinde bulunulan yıl; bir önceki ve üç sonraki yıl dahil. */
export async function fetchHolidays(country: string, year: number): Promise<Holiday[]> {
  "use cache";
  const from = year - 1;
  const to = year + 3;
  const list = (await fromGoogle(country, from, to)) ?? (await fromNager(country, from, to));
  if (list) cacheLife("weeks");
  else cacheLife({ stale: 300, revalidate: 3600, expire: 86_400 });
  return list ?? [];
}

/** Takvime giden liste: kaynak + elle doğrulanmış yıllar */
export async function getHolidays(now: string | Date = new Date()): Promise<Holiday[]> {
  return mergeHolidays(await fetchHolidays(HOLIDAY_COUNTRY, new Date(now).getFullYear()));
}
