/**
 * Türkiye resmî tatilleri (2026–2027).
 * Dinî bayramlar Diyanet takvimine göre; arifeler yarım gün.
 * TODO: Yıllar ilerledikçe bu liste genişletilmeli (ya da ayarlardan yönetilebilir olmalı).
 */
export type Holiday = { day: string; name: string; half?: boolean };

export const HOLIDAYS: Holiday[] = [
  // 2026
  { day: "2026-01-01", name: "Yılbaşı" },
  { day: "2026-03-19", name: "Ramazan Bayramı arifesi", half: true },
  { day: "2026-03-20", name: "Ramazan Bayramı" },
  { day: "2026-03-21", name: "Ramazan Bayramı" },
  { day: "2026-03-22", name: "Ramazan Bayramı" },
  { day: "2026-04-23", name: "Ulusal Egemenlik ve Çocuk Bayramı" },
  { day: "2026-05-01", name: "Emek ve Dayanışma Günü" },
  { day: "2026-05-19", name: "Atatürk'ü Anma, Gençlik ve Spor Bayramı" },
  { day: "2026-05-26", name: "Kurban Bayramı arifesi", half: true },
  { day: "2026-05-27", name: "Kurban Bayramı" },
  { day: "2026-05-28", name: "Kurban Bayramı" },
  { day: "2026-05-29", name: "Kurban Bayramı" },
  { day: "2026-05-30", name: "Kurban Bayramı" },
  { day: "2026-07-15", name: "Demokrasi ve Millî Birlik Günü" },
  { day: "2026-08-30", name: "Zafer Bayramı" },
  { day: "2026-10-28", name: "Cumhuriyet Bayramı arifesi", half: true },
  { day: "2026-10-29", name: "Cumhuriyet Bayramı" },
  // 2027
  { day: "2027-01-01", name: "Yılbaşı" },
  { day: "2027-03-08", name: "Ramazan Bayramı arifesi", half: true },
  { day: "2027-03-09", name: "Ramazan Bayramı" },
  { day: "2027-03-10", name: "Ramazan Bayramı" },
  { day: "2027-03-11", name: "Ramazan Bayramı" },
  { day: "2027-04-23", name: "Ulusal Egemenlik ve Çocuk Bayramı" },
  { day: "2027-05-01", name: "Emek ve Dayanışma Günü" },
  { day: "2027-05-15", name: "Kurban Bayramı arifesi", half: true },
  { day: "2027-05-16", name: "Kurban Bayramı" },
  { day: "2027-05-17", name: "Kurban Bayramı" },
  { day: "2027-05-18", name: "Kurban Bayramı" },
  { day: "2027-05-19", name: "Kurban Bayramı · Atatürk'ü Anma, Gençlik ve Spor Bayramı" },
  { day: "2027-07-15", name: "Demokrasi ve Millî Birlik Günü" },
  { day: "2027-08-30", name: "Zafer Bayramı" },
  { day: "2027-10-28", name: "Cumhuriyet Bayramı arifesi", half: true },
  { day: "2027-10-29", name: "Cumhuriyet Bayramı" },
];

const BY_DAY = new Map(HOLIDAYS.map((h) => [h.day, h]));

export function holidayOn(day: string): Holiday | undefined {
  return BY_DAY.get(day);
}
