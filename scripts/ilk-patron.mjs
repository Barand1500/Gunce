// İlk patron hesabını oluşturur (veritabanı boşken, sunucuda bir kez).
//
//   node scripts/ilk-patron.mjs "Murat Yılmaz" murat@firma.com
//
// Şifre komut satırına YAZILMAZ (geçmişte kalmasın): sorulur, ekranda görünmez.
// Sonrasında herkes uygulamadan Ekip → Kişi ekle → Davet linki ile katılır.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import readline from "node:readline";
import { hashPassword } from "better-auth/crypto";
import mariadb from "mariadb";

const [name, email] = process.argv.slice(2);
if (!name || !email || !email.includes("@")) {
  console.error('Kullanım: node scripts/ilk-patron.mjs "Ad Soyad" e-posta@firma.com');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL tanımlı değil (.env).");
  process.exit(1);
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => rl.output.write(s.includes(question) ? s : "*");
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

const password = await askHidden("Şifre (en az 10 karakter): ");
if (password.length < 10) {
  console.error("Şifre çok kısa.");
  process.exit(1);
}
const again = await askHidden("Şifre (tekrar): ");
if (again !== password) {
  console.error("Şifreler aynı değil.");
  process.exit(1);
}

const id = () => randomBytes(16).toString("hex");
const conn = await mariadb.createConnection(process.env.DATABASE_URL);
try {
  const [{ n }] = await conn.query("SELECT COUNT(*) AS n FROM `user` WHERE role = 'OWNER'");
  if (Number(n) > 0) {
    console.error("Zaten bir patron hesabı var. Yeni kişiler uygulamadan davet edilir.");
    process.exit(1);
  }
  const userId = id();
  const now = new Date();
  await conn.beginTransaction();
  await conn.query(
    "INSERT INTO `user` (id, name, email, emailVerified, createdAt, updatedAt, role, title, isActive, branchId) VALUES (?, ?, ?, 1, ?, ?, 'OWNER', 'Genel Müdür', 1, 'ant')",
    [userId, name.trim(), email.trim().toLowerCase(), now, now],
  );
  await conn.query(
    "INSERT INTO `account` (id, accountId, providerId, userId, password, createdAt, updatedAt) VALUES (?, ?, 'credential', ?, ?, ?, ?)",
    [id(), userId, userId, await hashPassword(password), now, now],
  );
  await conn.commit();
  console.log(`Tamam: ${name} (${email}) patron olarak oluşturuldu. Artık giriş yapabilir.`);
} catch (e) {
  await conn.rollback().catch(() => {});
  console.error("Olmadı:", e.message);
  process.exitCode = 1;
} finally {
  await conn.end();
}
