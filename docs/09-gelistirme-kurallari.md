# 09 — Geliştirme Kuralları

## Dil
- Kod (değişken, fonksiyon, dosya adı): **İngilizce**.
- Arayüz metinleri, URL'ler ve dokümanlar: **Türkçe** (`/giris`, `/projeler`, `/gorevler`).

## İsimlendirme
- Dosya: `kebab-case.tsx` — Bileşen: `PascalCase` — Fonksiyon/değişken: `camelCase`
- Server Action dosyaları: `features/<modül>/actions.ts`
- zod şemaları: `features/<modül>/schema.ts`

## Stil
- Renk için **yalnızca token sınıfları**: `bg-card`, `text-primary`, `border-border`.
  `bg-[#C2573A]` gibi sabit değerler **yasak**.
- Ortak sınıf birleştirme: `cn()` (`src/lib/utils.ts`).
- Animasyon değerleri `src/theme/motion.ts`'den alınır.

## Bileşenler
- Önce `components/ui` içindekilere bakılır; yoksa shadcn/21st.dev'den eklenir.
- Bir bileşen yalnızca tek modülde kullanılıyorsa `features/<modül>/components` içinde durur.

## Git
- Ana dal: `main` (her zaman çalışır durumda, canlıya giden dal).
- Geliştirme: `feat/<konu>`, `fix/<konu>` dalları.
- Commit mesajı: `feat: giriş ekranı`, `fix: OTP yapıştırma`, `docs: deploy rehberi`.

## Doküman
- Yeni bir özellik eklendiğinde ilgili `docs/` dosyası ve
  [Yol Haritası](08-yol-haritasi.md) güncellenir.
- Önemli teknik kararlar [Karar Günlüğü](10-karar-gunlugu.md)'ne yazılır.
