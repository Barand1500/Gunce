import "server-only";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Veritabanı bağlantısı (MySQL / MariaDB, Prisma 7 + mariadb sürücüsü).
 * DATABASE_URL yoksa uygulama DEMO MODUNDA çalışır ve bu dosya çağrılmaz.
 * Geliştirmede her dosya değişiminde yeni bağlantı havuzu açılmasın diye tek örnek saklanır.
 */

export const hasDatabase = Boolean(process.env.DATABASE_URL);

const g = globalThis as unknown as { __guncePrisma?: PrismaClient };

export function db(): PrismaClient {
  if (!hasDatabase) throw new Error("DATABASE_URL tanımlı değil (demo modu).");
  if (!g.__guncePrisma) {
    const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);
    g.__guncePrisma = new PrismaClient({ adapter });
  }
  return g.__guncePrisma;
}
