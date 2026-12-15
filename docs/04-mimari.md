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
| Veritabanı | **MySQL / MariaDB + Prisma 7** (`@prisma/adapter-mariadb`) | CloudPanel'de hazır |
| Kimlik | **Better Auth 1.7** | E-posta+şifre, e-posta kodu (OTP), kodla şifre yenileme, davet; admin eklentisi yalnızca bakış modu için |
| E-posta | **Nodemailer** (planlanan) | SMTP ayarları uygulama içinden |
| Çalıştırma | **Node.js + PM2** (CloudPanel) | Docker yok, root gerekmez |

## Klasör yapısı

```
.
├── docs/                    # Bu dokümanlar
├── prisma/                  # schema.prisma + migration'lar (prisma.config.ts kökte)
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
│   ├── server/              # Sadece sunucu: repo (veri kapısı), db.ts, auth/ (oturum, yetki, davet)
│   ├── proxy.ts             # İlk kapı: oturum çerezi yoksa /giris'e yönlendirir
│   ├── generated/prisma/    # Prisma istemcisi (üretilir, git'e girmez)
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
7. **Kimlik tek kapıdan:** Oturum yalnızca `src/server/auth/session.ts` ile okunur
   (`getSession`, `getCurrentUser`, `requireRole`). `repo.ts` her veride "kim bakıyor"u
   buradan alır; yetki kuralları `src/server/auth/permissions.ts`'te. `src/proxy.ts` yalnızca
   çerez var mı diye bakar (iyimser), asıl kontrol sunucuda.
8. **Demo modu:** `DATABASE_URL` yoksa kimlik bilgileri bellekte tutulur (örnek kişiler,
   ortak şifre `Gunce2027!`, giriş ekranında "hızlı giriş"). E-posta kodları ekranda gösterilir.
   Canlı derlemede veritabanı unutulursa demo kişileri açılmaz (kimse giremez).
   Demo modunda cihazlar ve güvenlik bildirimleri de bellekte; sunucu yeniden başlayınca sıfırlanır.
10. **Giriş güvenliği:** `src/server/auth/security.ts` her başarılı girişte `noteLogin` ile cihazı
   tanır (httpOnly `gunce-device` çerezi; tabloda yalnızca özeti). İlk cihaz sessizdir, sonraki yeni
   cihazlar `SECURITY` bildirimi üretir. Yazma işlemleri `viewOnlyBlock()` ile bakış modunu reddeder.
   Boşta kalınca kilit istemcide (`components/shell/idle-lock.tsx`): son hareket tüm sekmelerde
   ortak (localStorage + BroadcastChannel). "Bu cihazda kimler var" listesi yalnızca ad, e-posta ve
   avatarı tarayıcıda tutar (`gunce-known-accounts`), hiçbir gizli bilgi tutmaz.
9. **Dosyalar repoda değil:** Yüklenen dosyalar `UPLOAD_DIR` ile belirtilen,
   repo dışındaki bir klasöre yazılır.
