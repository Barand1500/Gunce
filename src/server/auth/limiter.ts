import "server-only";

/**
 * Basit deneme sınırlayıcı (bellekte). Better Auth'un kendi sınırlayıcısı yalnızca /api/auth
 * isteklerinde çalışır; Server Action'lar auth.api'yi doğrudan çağırdığı için burada da sınırlarız.
 * Tek sunucu süreci için yeterli (CloudPanel + PM2 tek örnek).
 */

type Bucket = { count: number; resetAt: number };
const g = globalThis as unknown as { __gunceLimiter?: Map<string, Bucket> };
const buckets = (g.__gunceLimiter ??= new Map());

/** true → izin var. `key` örn. "login:ahmet@…". */
export function hit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  b.count += 1;
  return b.count <= max;
}

export function clear(key: string) {
  buckets.delete(key);
}

/** Kalan bekleme (dakika, yukarı yuvarlanmış) */
export function waitMinutes(key: string) {
  const b = buckets.get(key);
  return b ? Math.max(1, Math.ceil((b.resetAt - Date.now()) / 60_000)) : 0;
}
