# 07 — Deploy (CloudPanel, git ile)

> Docker kullanılmaz, root yetkisi gerekmez. Her şey CloudPanel arayüzü + site kullanıcısı
> ile SSH üzerinden yapılır.

## 1. CloudPanel'de hazırlık

1. **Sites → Add Site → Create a Node.js Site**
   - Domain: ör. `panel.<alanadi>.com` (alt alan adı DNS'te sunucuya yönlendirilmiş olmalı)
   - Node.js sürümü: **22 LTS veya üzeri**
   - App Port: `3000`
2. **SSL/TLS → New Let's Encrypt Certificate**
3. **Databases → Add Database** (MySQL/MariaDB): veritabanı adı, kullanıcı, şifre not edilir.

## 2. İlk kurulum (SSH — site kullanıcısı ile)

```bash
cd ~/htdocs/panel.<alanadi>.com
git clone git@github.com:<kullanici>/<repo>.git .
cp .env.example .env
nano .env                    # DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL, UPLOAD_DIR ...
mkdir -p ~/gunce-storage     # yüklenen dosyalar (repo dışında)

npm ci                       # postinstall → prisma generate
npx prisma migrate deploy    # tabloları oluşturur / günceller
node scripts/ilk-patron.mjs "Ad Soyad" e-posta@firma.com   # ilk patron (şifre sorulur)
npm run build
pm2 start npm --name gunce -- start
pm2 save
```

> GitHub reposu özelse, sunucuda bir **deploy key** (`ssh-keygen`) oluşturulup
> GitHub → Repo → Settings → Deploy keys'e eklenir.

## 3. Güncelleme

```bash
cd ~/htdocs/panel.<alanadi>.com
bash scripts/deploy.sh
```

`scripts/deploy.sh` sırasıyla: `git pull` → `npm ci` → `prisma migrate deploy` →
`npm run build` → `pm2 reload gunce`.

## 4. Zamanlanmış işler (hatırlatmalar, e-posta raporları)

CloudPanel → Site → **Cron Jobs** (root gerekmez):

```
*/5 * * * *  curl -s -H "x-cron-secret: $CRON_SECRET" https://panel.<alanadi>.com/api/cron/tick
```

Uygulama her çağrıda zamanı gelen hatırlatma ve raporları kendisi belirler.

## 5. Ortam değişkenleri

Tam liste ve açıklamalar: [`.env.example`](../.env.example). Kimlik için zorunlu olanlar:

| Değişken | Ne |
|---|---|
| `DATABASE_URL` | `mysql://kullanici:sifre@127.0.0.1:3306/gunce` — **yoksa uygulama demo modunda açılır ve canlıda kimse giremez** |
| `BETTER_AUTH_SECRET` | En az 32 karakter rastgele (`openssl rand -base64 32`). Oturum çerezlerini imzalar; değişirse herkes yeniden giriş yapar |
| `BETTER_AUTH_URL` | Sitenin tam adresi, ör. `https://panel.<alanadi>.com` |
| `TRUSTED_ORIGINS` | (isteğe bağlı) Virgülle ek adresler |

**IP ve hız sınırı:** Giriş denemeleri IP başına sınırlanır. CloudPanel'in nginx'i `X-Forwarded-For`
başlığını ekler; uygulama bu başlığı okur.

**E-posta kodları:** SMTP Aşama 7'de bağlanacak. O zamana kadar canlıda "e-posta kodu ile giriş" ve
"şifremi unuttum" kodları gönderilemez (kodlar güvenlik nedeniyle günlüğe de yazılmaz); şifre ile giriş
ve davet çalışır.

**İlk patron hesabı:** Veritabanı boşken bir kez `node scripts/ilk-patron.mjs "Ad Soyad" e-posta` çalıştırılır;
şifre ekranda görünmeden sorulur. Sonrasında herkes Ekip → Kişi ekle → Davet linki ile katılır.
