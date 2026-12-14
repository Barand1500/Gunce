#!/usr/bin/env bash
# Günce — sunucuda güncelleme betiği (CloudPanel, site kullanıcısı ile çalıştırılır)
# Kullanım:  bash scripts/deploy.sh
set -euo pipefail

APP_NAME="gunce"
cd "$(dirname "$0")/.."

echo "▸ Kod çekiliyor..."
git pull --ff-only

echo "▸ Bağımlılıklar kuruluyor..."
npm ci

if [ -f prisma/schema.prisma ]; then
  echo "▸ Veritabanı güncelleniyor..."
  npx prisma migrate deploy
fi

echo "▸ Derleniyor..."
npm run build

echo "▸ Yeniden başlatılıyor..."
if pm2 describe "$APP_NAME" > /dev/null 2>&1; then
  pm2 reload "$APP_NAME"
else
  pm2 start npm --name "$APP_NAME" -- start
  pm2 save
fi

echo "✓ Günce güncellendi."
