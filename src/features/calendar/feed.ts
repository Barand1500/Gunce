import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { auth, authReady } from "@/server/auth/auth";
import type { Role } from "@/server/types";
import { addDaysYmd, isYmd, ymd } from "./dates";
import { getHolidays } from "./holiday-source";
import { holidayLookup, type Holiday } from "./holidays";
import { paydayOf } from "./payday";
import { getPayday, listEvents } from "./server";
import type { CalEvent } from "./types";

/*
 * Takvim aboneliği (.ics) — telefonun / bilgisayarın takvim uygulaması bu adresi saatte bir okur.
 *
 * Bağlantı oturum çerezi istemez (takvim uygulamaları giriş yapamaz); bu yüzden adres GİZLİDİR:
 *   /api/takvim/<kişi>.<sürüm>.<imza>.ics
 * İmza sunucunun gizli anahtarıyla (HMAC-SHA256) atılır; tahmin edilemez, veritabanında saklanmaz.
 * "Bağlantıyı yenile" sürümü bir artırır → eski bağlantı anında ölür. "Kapat" sürümü siler.
 * Akışa yalnızca kişinin zaten görebildikleri girer (listEvents → canSee): kendi notları, şirket etkinlikleri,
 * davet edildiği toplantılar, resmî tatiller ve maaş günü (tutar asla yok).
 */

type FeedUser = { id: string; name: string; role: Role; branchId: string };

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");

async function sign(userId: string, version: number) {
  const ctx = await auth.$context;
  return createHmac("sha256", ctx.secret).update(`gunce-ics|${userId}|${version}`).digest("base64url");
}

export async function feedToken(userId: string, version: number) {
  return `${b64(userId)}.${version}.${await sign(userId, version)}`;
}

/** Bağlantıdaki belirteç geçerliyse sahibini döner (pasif hesap, kapatılmış ya da yenilenmiş bağlantı → null) */
export async function feedOwner(token: string): Promise<FeedUser | null> {
  const m = /^([A-Za-z0-9_-]{1,96})\.(\d{1,9})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!m) return null;
  const userId = Buffer.from(m[1], "base64url").toString("utf8");
  const version = Number(m[2]);
  const expected = Buffer.from(await sign(userId, version));
  const given = Buffer.from(m[3]);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  await authReady();
  const ctx = await auth.$context;
  const u = (await ctx.internalAdapter.findUserById(userId)) as Record<string, unknown> | null;
  if (!u || u.isActive === false || u.banned === true) return null;
  if (Number(u.calFeed) !== version) return null;
  const role = u.role === "OWNER" || u.role === "MANAGER" ? u.role : "EMPLOYEE";
  return { id: String(u.id), name: String(u.name ?? ""), role, branchId: String(u.branchId ?? "") };
}

/* ─── iCalendar (RFC 5545) ─────────────────────────────────── */

/** Metin değerlerinde \ ; , ve satır sonu kaçışı */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** 75 baytı aşan satırlar katlanır (çok baytlı Türkçe harfler bölünmeden) */
function fold(line: string) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = out.length ? 74 : 75; // devam satırları bir boşlukla başlar
    if (size + n > limit) {
      out.push(cur);
      cur = "";
      size = 0;
    }
    cur += ch;
    size += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

/** Tüm gün kaydının günü: "YYYY-MM-DD" ya da ISO (yerel gün) */
const dayOf = (s: string): string => (isYmd(s) ? s : ymd(new Date(s)));

/** ISO → 20261216T093000Z */
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
/** "2026-12-16" → 20261216 */
const date = (ymd: string) => ymd.replace(/-/g, "");

function eventLines(e: CalEvent, stamp: string): string[] {
  const lines = ["BEGIN:VEVENT", `UID:${e.id}@gunce`, `DTSTAMP:${utc(e.updatedAt || stamp)}`];
  if (e.allDay) {
    const start = dayOf(e.start);
    const last = e.end ? dayOf(e.end) : start;
    // Tüm gün kayıtlarında bitiş günü dahil değildir → son günün ertesi
    lines.push(`DTSTART;VALUE=DATE:${date(start)}`, `DTEND;VALUE=DATE:${date(addDaysYmd(last < start ? start : last, 1))}`);
  } else {
    const start = Date.parse(e.start);
    const end = e.end ? Date.parse(e.end) : start + 30 * 60_000;
    lines.push(`DTSTART:${utc(e.start)}`, `DTEND:${utc(new Date(Math.max(end, start + 60_000)).toISOString())}`);
  }
  lines.push(`SUMMARY:${esc(e.title)}`);
  if (e.note) lines.push(`DESCRIPTION:${esc(e.note)}`);
  lines.push(`CATEGORIES:${e.audience === "SELF" ? "Notlarım" : e.kind === "MEETING" ? "Toplantı" : "Şirket"}`);
  if (e.audience === "SELF") lines.push("CLASS:PRIVATE");
  if (e.remindAt && !Number.isNaN(Date.parse(e.remindAt)))
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER;VALUE=DATE-TIME:${utc(e.remindAt)}`, "END:VALARM");
  lines.push("END:VEVENT");
  return lines;
}

function allDayLines(uid: string, day: string, title: string, stamp: string, note?: string): string[] {
  return [
    "BEGIN:VEVENT",
    `UID:${uid}@gunce`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${date(day)}`,
    `DTEND;VALUE=DATE:${date(addDaysYmd(day, 1))}`,
    `SUMMARY:${esc(title)}`,
    ...(note ? [`DESCRIPTION:${esc(note)}`] : []),
    "TRANSP:TRANSPARENT",
    "END:VEVENT",
  ];
}

/** Kişinin takvim akışı (.ics metni) */
export async function buildFeed(user: FeedUser, now = new Date()): Promise<string> {
  const [events, payday, holidays] = await Promise.all([listEvents(user), getPayday(), getHolidays(now)]);
  const stamp = utc(now.toISOString());
  const from = addDaysYmd(now.toISOString().slice(0, 10), -60);
  const to = addDaysYmd(from, 60 + 400);

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Günce//Takvim//TR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Günce",
    "X-WR-CALDESC:Notların\\, şirket günleri\\, toplantılar ve resmî tatiller",
    "X-WR-TIMEZONE:Europe/Istanbul",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  for (const e of events) lines.push(...eventLines(e, now.toISOString()));

  for (const h of holidays.filter((x: Holiday) => x.day >= from && x.day <= to))
    lines.push(
      ...allDayLines(
        `hol-${h.day}`,
        h.day,
        `🎈 ${h.name}${h.half ? " (yarım gün)" : ""}`,
        stamp,
        h.tentative ? "Tarih henüz kesinleşmedi." : undefined,
      ),
    );

  // Maaş günleri: yalnızca gün (tutar hiçbir yerde yok)
  const on = holidayLookup(holidays);
  const [fy, fm] = from.split("-").map(Number);
  for (let i = 0; i < 14; i++) {
    const d = new Date(fy, fm - 1 + i, 1);
    const day = paydayOf(payday, d.getFullYear(), d.getMonth(), on);
    if (day && day >= from && day <= to) lines.push(...allDayLines(`pay-${day}`, day, "💸 Maaş günü", stamp));
  }

  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
