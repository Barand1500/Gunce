import "server-only";
import { hashPassword } from "better-auth/crypto";
import { defaultPhone, passwordChangedAt } from "@/features/account/data";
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
  /** Kişi → bildiği cihazların özetleri (yeni cihaz bildirimi için) */
  devices: Map<string, Map<string, { label: string; firstSeenAt: Date; lastSeenAt: Date }>>;
  /** Sunucudan gelen bildirimler (şimdilik güvenlik) */
  notifications: { id: string; userId: string; type: string; title: string; body: string; href: string; createdAt: Date }[];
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
        phone: defaultPhone(u.id),
        branchId: u.branchId,
        isActive: true,
        banned: false,
      });
      db.account.push({
        id: `acc-${u.id}`,
        accountId: u.id,
        providerId: "credential",
        userId: u.id,
        password: hash,
        // Örnek: şifre birkaç ay önce değişmiş gibi (Hesabım → "Son değişiklik")
        createdAt: new Date(passwordChangedAt(u.id, at.toISOString())),
        updatedAt: new Date(passwordChangedAt(u.id, at.toISOString())),
      });
    }
  })();
  return { db, ready, otps: new Map(), usedInvites: new Set(), devices: new Map(), notifications: [] };
}

export function demo(): DemoState {
  const d = (g.__gunceDemo ??= create());
  // Geliştirmede kod değişince eski bellek nesnesi kalır: sonradan eklenen alanlar tamamlanır
  d.devices ??= new Map();
  d.notifications ??= [];
  return d;
}

/** Demo veritabanına sonradan eklenen (davetle gelen) kişiler — örnek veride yoklar. */
export function demoExtraUsers() {
  const known = new Set(mockUsers.map((u) => u.id));
  return demo().db.user.filter((u) => !known.has(String(u.id)));
}
