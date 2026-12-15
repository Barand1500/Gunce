import "server-only";
import { hashPassword } from "better-auth/crypto";
import { users as mockUsers } from "../mock/data";

/**
 * DEMO MODU — veritabanı (DATABASE_URL) yokken kimlik bilgileri bellekte tutulur.
 *
 * • Örnek veriyle aynı kişiler (aynı id/e-posta/rol) ortak bir demo şifresiyle açılır.
 * • Sunucu yeniden başlayınca oturumlar silinir (yeniden giriş yapılır).
 * • Geliştirme sırasında dosya değişince modül yeniden yüklenir; veriler kaybolmasın diye
 *   `globalThis` üzerinde saklanır.
 *
 * Canlıda (DATABASE_URL tanımlıysa) bu dosya hiç kullanılmaz.
 */

export const DEMO_PASSWORD = "Gunce2027!";

export type MemoryDB = Record<string, Record<string, unknown>[]>;

type DemoState = {
  db: MemoryDB;
  ready: Promise<void>;
  /** Geliştirme kolaylığı: son gönderilen e-posta kodları (e-posta|tür → kod) */
  otps: Map<string, string>;
  /** Kullanılmış davet kodları */
  usedInvites: Set<string>;
};

const g = globalThis as unknown as { __gunceDemo?: DemoState };

function create(): DemoState {
  const db: MemoryDB = { user: [], session: [], account: [], verification: [] };
  const ready = (async () => {
    // Güvenlik: canlı derlemede veritabanı unutulursa demo kişileri AÇILMAZ (kimse giremez).
    // Bilerek demo istenirse: GUNCE_DEMO=1
    if (process.env.NODE_ENV === "production" && process.env.GUNCE_DEMO !== "1") return;
    const hash = await hashPassword(DEMO_PASSWORD);
    const at = new Date();
    for (const u of mockUsers) {
      db.user.push({
        id: u.id,
        name: u.name,
        email: u.email,
        emailVerified: true,
        image: null,
        createdAt: at,
        updatedAt: at,
        role: u.role,
        title: u.title,
        avatar: u.avatar ?? null,
        branchId: u.branchId,
        isActive: true,
      });
      db.account.push({
        id: `acc-${u.id}`,
        accountId: u.id,
        providerId: "credential",
        userId: u.id,
        password: hash,
        createdAt: at,
        updatedAt: at,
      });
    }
  })();
  return { db, ready, otps: new Map(), usedInvites: new Set() };
}

export function demo(): DemoState {
  return (g.__gunceDemo ??= create());
}

/** Demo veritabanına sonradan eklenen (davetle gelen) kişiler — örnek veride yoklar. */
export function demoExtraUsers() {
  const known = new Set(mockUsers.map((u) => u.id));
  return demo().db.user.filter((u) => !known.has(String(u.id)));
}
