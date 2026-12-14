# Günce

> Her gün, bir iz.

GÜZEL Teknoloji'nin şirket içi iş takip ve günlük raporlama uygulaması.
Nevşehir yazılım ekibi ne yaptığını yazar, yönetim tek bakışta görür ve geri dönüş yapar.

## Geliştirme

```bash
npm install
cp .env.example .env
npm run dev          # http://localhost:3000
```

| Komut | Açıklama |
|-------|----------|
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Üretim derlemesi |
| `npm start` | Derlenmiş uygulamayı çalıştırır |
| `npm run lint` | Kod kontrolü |
| `npm run typecheck` | TypeScript kontrolü |
| `npm run format` | Prettier ile biçimlendirme |

## Dokümantasyon

Tüm dokümanlar [`docs/`](docs/README.md) klasöründedir:
proje tanımı, roller, modüller, mimari, veritabanı, tasarım dili, deploy rehberi ve yol haritası.

## Renkleri değiştirmek

Tüm renkler tek dosyadadır: [`src/theme/tokens.css`](src/theme/tokens.css).
