import { TIME_ZONE } from "./utils";

const rtf = new Intl.RelativeTimeFormat("tr", { numeric: "auto" });

/** "5 dk önce", "2 saat önce", "dün", "3 gün sonra" — `now` sunucudan gelir (hidrasyon tutarlılığı). */
export function relativeTime(iso: string, nowIso: string) {
  const diff = (Date.parse(iso) - Date.parse(nowIso)) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "az önce";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return rtf.format(Math.round(diff / (86400 * 30)), "month");
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  return new Intl.DateTimeFormat("tr-TR", { timeZone: TIME_ZONE, ...opts }).format(new Date(iso));
}

export function formatTime(iso: string) {
  return formatDate(iso, { hour: "2-digit", minute: "2-digit" });
}

/** Rapor akışındaki gün başlığı: Bugün / Dün / 12 Aralık Cuma */
export function dayLabel(iso: string, nowIso: string) {
  const key = (s: string) => formatDate(s, { year: "numeric", month: "2-digit", day: "2-digit" });
  const today = key(nowIso);
  const yesterday = key(new Date(Date.parse(nowIso) - 86_400_000).toISOString());
  const k = key(iso);
  if (k === today) return "Bugün";
  if (k === yesterday) return "Dün";
  return formatDate(iso, { day: "numeric", month: "long", weekday: "long" });
}

export function dayKey(iso: string) {
  return formatDate(iso, { year: "numeric", month: "2-digit", day: "2-digit" });
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toLocaleUpperCase("tr"))
    .join("");
}

export function firstName(name: string) {
  return name.split(" ")[0];
}

/** Özel ada yönelme eki: Ahmet'e, Can'a, Emre'ye, Murat'a, Zeynep'e, Selin'e */
export function dative(name: string) {
  const vowels = name.toLocaleLowerCase("tr").match(/[aeıioöuü]/g);
  const back = "aıou".includes(vowels?.at(-1) ?? "e");
  const endsVowel = /[aeıioöuü]$/i.test(name);
  return `${name}'${endsVowel ? "y" : ""}${back ? "a" : "e"}`;
}

/** Özel ada tamlayan eki: Elif'in, Emre'nin, Can'ın, Burak'ın, Selin'in, Ozan'ın */
export function genitive(name: string) {
  const v = name.toLocaleLowerCase("tr").match(/[aeıioöuü]/g)?.at(-1) ?? "e";
  const suffix = "aı".includes(v) ? "ın" : "ei".includes(v) ? "in" : "ou".includes(v) ? "un" : "ün";
  return `${name}'${/[aeıioöuü]$/i.test(name) ? "n" : ""}${suffix}`;
}

/** Kutlama cümlesi: "Bugün Elif'in doğum günü", "Emre'nin Günce'deki 3. yılı"; kendin için "senin" */
export function celebrationLine(c: { kind: "birthday" | "anniversary"; years?: number }, name: string | null) {
  if (!name) return c.kind === "birthday" ? "Bugün senin doğum günün" : `Bugün Günce'deki ${c.years}. yılın`;
  return c.kind === "birthday"
    ? `Bugün ${genitive(name)} doğum günü`
    : `${genitive(name)} Günce'deki ${c.years}. yılı`;
}

/** İstanbul saatine göre günün saati, ondalıklı (10:30 → 10.5) */
export function clockHours(iso: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(
    new Date(iso),
  );
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h + m / 60;
}

/** "1 sa 20 dk" / "45 dk" */
export function formatDuration(ms: number) {
  const mins = Math.max(0, Math.round(ms / 60_000));
  if (mins < 60) return `${mins} dk`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} sa ${m} dk` : `${h} sa`;
}
