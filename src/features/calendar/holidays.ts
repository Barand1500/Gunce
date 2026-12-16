/**
 * Resmî tatiller — sunucu ve tarayıcı ortak.
 *
 * Kaynak sırası (bkz. holiday-source.ts):
 *  1. Bu dosyadaki ELLE DOĞRULANMIŞ liste (Diyanet takvimiyle karşılaştırıldı). Bir yıl burada varsa o yıl
 *     için API'ye bakılmaz: ücretsiz kaynaklar dinî bayramları astronomik tahminle verir ve Türkiye'de bir
 *     gün kayabiliyor (ör. 2027 Ramazan Bayramı: Diyanet 9–11 Mart, API'ler 10–12 Mart).
 *  2. Diğer yıllar ücretsiz bir kaynaktan sunucuda çekilir ve önbelleğe alınır; "kesin değil" diye işaretlenir.
 *  3. Kaynak açılmazsa yalnızca bu liste kullanılır (takvim boş kalmaz).
 *
 * Yeni bir yıl Diyanet tarafından ilan edilince CURATED'a eklemek yeterli.
 */
export type Holiday = {
  day: string;
  name: string;
  /** Arife: 13.00'ten sonra tatil */
  half?: boolean;
  /** Dinî bayramın tarihi henüz kesinleşmedi (tahmin) */
  tentative?: boolean;
};

/** Tatil takviminin ülkesi (ISO 3166-1). Başka bir ülkede satılırsa yalnızca bu değişir. */
export const HOLIDAY_COUNTRY = "TR";

export const CURATED: Holiday[] = [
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

/** Geriye uyum: elle doğrulanmış liste */
export const HOLIDAYS = CURATED;

const CURATED_YEARS = new Set(CURATED.map((h) => h.day.slice(0, 4)));

/** Kaynaktan gelen liste + elle doğrulanmış liste (doğrulanmış yıllarda kaynak yok sayılır), güne göre sıralı */
export function mergeHolidays(fetched: Holiday[]): Holiday[] {
  return [...CURATED, ...fetched.filter((h) => !CURATED_YEARS.has(h.day.slice(0, 4)))].sort((a, b) =>
    a.day.localeCompare(b.day),
  );
}

/** Bir listeden gün → tatil araması */
export function holidayLookup(list: Holiday[]): (day: string) => Holiday | undefined {
  const map = new Map(list.map((h) => [h.day, h]));
  return (day) => map.get(day);
}

const curatedOn = holidayLookup(CURATED);

/** Elle doğrulanmış listeden arama (sunucudan liste gelmeyen yerlerde: Ayarlar, Masam) */
export function holidayOn(day: string): Holiday | undefined {
  return curatedOn(day);
}
