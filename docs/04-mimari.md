# 04 — Mimari

## Teknoloji yığını

| Katman | Seçim | Neden |
|--------|-------|-------|
| Çatı | **Next.js 16 (App Router) + React 19 + TypeScript** | Ön yüz + arka yüz tek projede, tek deploy |
| Stil | **Tailwind CSS v4** | Tasarım değişkenleri (token) ile hızlı ve tutarlı |
| Bileşen | **shadcn/ui uyumlu** yapı | 21st.dev bileşenleri doğrudan eklenebilir |
| Animasyon | **Motion** (Framer Motion) | Akıcı, fizik tabanlı animasyonlar |
| İkon | **lucide-react** | Sade, tutarlı ikon seti |
| Tema | **next-themes** | Açık (krem) / koyu tema |
| Doğrulama | **zod** | Form ve sunucu verisi doğrulama |
| Veritabanı | **MySQL / MariaDB + Prisma** | CloudPanel'de hazır |
| Kimlik | **Better Auth** (planlanan) | E-posta+şifre ve e-posta kodu (OTP) eklentisi |
| E-posta | **Nodemailer** (planlanan) | SMTP ayarları uygulama içinden |
| Çalıştırma | **Node.js + PM2** (CloudPanel) | Docker yok, root gerekmez |

## Klasör yapısı

```
.
├── docs/                    # Bu dokümanlar
├── prisma/                  # Veritabanı şeması ve migration'lar (Aşama 1)
├── public/
│   └── brand/               # Logo, favicon, PWA ikonları
├── scripts/
│   └── deploy.sh            # Sunucuda güncelleme betiği
├── src/
│   ├── app/                 # Sayfalar (routing)
│   │   ├── (auth)/          # Giriş, kod ile giriş, şifre sıfırlama
│   │   ├── (panel)/         # Giriş sonrası tüm ekranlar (Aşama 2)
│   │   ├── api/             # Route handler'lar (cron, upload)
│   │   ├── globals.css
│   │   └── layout.tsx
│   ├── components/
│   │   ├── brand/           # Logo, splash, marka parçaları
│   │   ├── motion/          # Yeniden kullanılabilir animasyon bileşenleri
│   │   ├── providers/       # Tema vb. sağlayıcılar
│   │   └── ui/              # Temel bileşenler (button, input, ...)
│   ├── features/            # Modül bazlı kod: auth, projects, tasks, reports, ...
│   │   └── <modül>/
│   │       ├── components/
│   │       ├── actions.ts   # Server Actions
│   │       └── schema.ts    # zod şemaları
│   ├── lib/                 # Saf yardımcılar (cn, tarih, format)
│   ├── server/              # Sadece sunucu: db, auth, mail, storage (Aşama 1)
│   └── theme/               # ⭐ TASARIM KAYNAĞI: tokens.css, fonts.ts, motion.ts
└── .env.example
```

## İlkeler

1. **Tek renk kaynağı:** Hiçbir bileşende sabit renk kodu yazılmaz. Tüm renkler
   `src/theme/tokens.css` içinden gelir. Palet değişikliği = tek dosya.
2. **Özellik bazlı klasörleme:** Bir modülün her şeyi `features/<modül>` içinde.
3. **Sunucu önce:** Veri okuma Server Component'lerde, yazma Server Action'larda.
   İstemci bileşeni yalnızca etkileşim gerektiğinde.
4. **Mobil ve masaüstü ayrı düşünülür:** Aynı veri, iki ayrı düzen
   (masaüstü: yan menü · mobil: alt menü + tam ekran sayfalar).
5. **Veri tek kapıdan:** Sayfalar veriyi yalnızca `src/server/repo.ts` üzerinden alır.
   Şu an örnek veri (`src/server/mock`) okunur; veritabanı bağlanınca yalnızca bu dosyanın
   içi Prisma sorgularıyla değişir. Fonksiyonlar `await io()` ile başlar (Cache Components:
   "her istekte taze"). İstemcide yapılan değişiklikler şimdilik `src/stores/workspace.ts` içinde tutulur.
6. **Asistan saf fonksiyondur:** `src/server/assistant.ts` — veriye bakıp kural tabanlı içgörü üretir.
7. **Dosyalar repoda değil:** Yüklenen dosyalar `UPLOAD_DIR` ile belirtilen,
   repo dışındaki bir klasöre yazılır.
