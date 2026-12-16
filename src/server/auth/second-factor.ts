import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

/*
 * İkinci adımın geçildiğini Better Auth kancasına (auth.ts › hooks.before) bildiren işaret.
 * Yalnızca bu süreç içinde, sunucu kodunda kurulabilir; HTTP isteğiyle taklit edilemez.
 * Ayrı dosya: auth.ts ↔ two-factor.ts döngüsel içe aktarma olmasın diye.
 */

const g = globalThis as unknown as { __gunce2faPass?: AsyncLocalStorage<string> };
const store = (g.__gunce2faPass ??= new AsyncLocalStorage<string>());

/** Bu kişi için ikinci adım bu çağrı zincirinde geçildi mi? */
export function secondFactorPassed(userId: string) {
  return store.getStore() === userId;
}

/** İkinci adımı geçmiş (ya da muaf: demo hızlı giriş) bir girişi Better Auth'a yaptırır */
export function withSecondFactor<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  return store.run(userId, fn);
}

/** Kişide iki adımlı giriş açık mı (açıksa açıldığı an) */
export function twoFactorSince(user: Record<string, unknown> | null | undefined): Date | null {
  const v = user?.twoFactorAt;
  if (!v) return null;
  const d = new Date(v as string | Date);
  return Number.isNaN(d.getTime()) ? null : d;
}
