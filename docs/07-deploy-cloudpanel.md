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
nano .env                    # DATABASE_URL, AUTH_SECRET, UPLOAD_DIR, APP_URL ...
mkdir -p ~/gunce-storage     # yüklenen dosyalar (repo dışında)

npm ci
npx prisma migrate deploy    # Aşama 1'den itibaren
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

Tam liste ve açıklamalar: [`.env.example`](../.env.example)
