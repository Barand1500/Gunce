import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Tailwind sınıflarını çakışmasız birleştirir (shadcn standardı). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const TIME_ZONE = "Europe/Istanbul";

/** Türkiye saatine göre günün parçaları. */
export function todayParts(date = new Date()) {
  const fmt = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("tr-TR", { timeZone: TIME_ZONE, ...o }).format(date);
  return {
    day: Number(fmt({ day: "numeric" })),
    month: fmt({ month: "long" }),
    weekday: fmt({ weekday: "long" }),
    year: Number(fmt({ year: "numeric" })),
    hour: Number(fmt({ hour: "numeric", hourCycle: "h23" })),
  };
}

/** Günün saatine göre Türkçe selamlama. */
export function greeting(date = new Date()) {
  const h = todayParts(date).hour;
  if (h < 5) return "İyi geceler";
  if (h < 12) return "Günaydın";
  if (h < 18) return "İyi günler";
  return "İyi akşamlar";
}
