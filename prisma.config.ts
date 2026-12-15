import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Prisma 7 ayarı. Bağlantı adresi .env'deki DATABASE_URL'den okunur.
 * Yerelde veritabanı yoksa `prisma generate` yine çalışır (adres gerekmez).
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
