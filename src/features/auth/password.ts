/**
 * Yeni şifre kuralları — hem formda (anlık geri bildirim) hem sunucu doğrulamasında kullanılır.
 * Güç, Kapadokya balonunun yüksekliğiyle gösterilir: her kural balonu bir kat yukarı taşır.
 */
export const PASSWORD_RULES = [
  { id: "len", label: "En az 8 karakter", test: (p: string) => p.length >= 8 },
  { id: "case", label: "Büyük ve küçük harf", test: (p: string) => /\p{Lu}/u.test(p) && /\p{Ll}/u.test(p) },
  { id: "num", label: "En az bir rakam", test: (p: string) => /\d/.test(p) },
  { id: "sym", label: "Sembol ya da 12+ karakter", test: (p: string) => /[^\p{L}\d\s]/u.test(p) || p.length >= 12 },
] as const;

export function passwordScore(p: string) {
  return PASSWORD_RULES.filter((r) => r.test(p)).length;
}

/** Kabul için: 8 karakter şart + en az 3 kural */
export function passwordOk(p: string) {
  return p.length >= 8 && passwordScore(p) >= 3;
}

export const ALTITUDE = ["Yerde", "Isınıyor", "Havalandı", "Yükseliyor", "Bulutların üstünde"] as const;
