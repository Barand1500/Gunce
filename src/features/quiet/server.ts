import "server-only";
import { workHours as mockHours } from "@/server/mock/data";
import { DEFAULT_HOURS, type WorkHours } from "./hours";

/*
 * Mesai saatlerinin sunucudaki kaydı. Herkes birbirinin saatini görür (mesai dışına yazılan mesaj
 * için), bu yüzden tarayıcıda değil sunucuda tutulur.
 * Şimdilik süreç belleğinde (demo: geliştirme sunucusu yeniden başlayınca örnek saatlere döner).
 * TODO(Aşama 1): User tablosuna workStart / workEnd / workDays sütunları; burası Prisma'dan okuyup yazacak.
 */

const store = globalThis as typeof globalThis & { __gunceWorkHours?: Map<string, WorkHours> };
const saved = () => (store.__gunceWorkHours ??= new Map());

export function hoursOf(userId: string): WorkHours {
  return saved().get(userId) ?? mockHours[userId] ?? DEFAULT_HOURS;
}

export function hoursFor(userIds: string[]): Record<string, WorkHours> {
  return Object.fromEntries(userIds.map((id) => [id, hoursOf(id)]));
}

export function saveHours(userId: string, h: WorkHours) {
  saved().set(userId, { start: h.start, end: h.end, days: [...new Set(h.days)].sort() });
}
