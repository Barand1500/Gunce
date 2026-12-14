# 06 — Tasarım Dili

## Marka

- **Ad:** Günce — Türkçede "günlük" (gün + -ce). Her gün tutulan kayıt.
- **Söz:** *Her gün, bir iz.*
- **Hikâye:** Kapadokya'da doğan güneş, Akdeniz'de batar. Günce iki şehri aynı günün
  içinde buluşturur.
- **Logo:** "G" harfi, ufuktan doğan bir güneş yayı olarak çizilir. Yayın ucunda güneşi
  temsil eden bir nokta vardır. Açılışta yay çizilir, ardından güneş doğar.

## Renk — "Kapadokya Gün Batımı"

**Tek kaynak:** [`src/theme/tokens.css`](../src/theme/tokens.css). Bileşenlerde hex kodu
kullanılmaz; yalnızca `bg-primary`, `text-muted-foreground` gibi token sınıfları kullanılır.

| Token | Açık (krem) | Koyu | Kullanım |
|-------|-------------|------|----------|
| `background` | `#F4EEE4` | `#14110F` | Sayfa zemini |
| `card` | `#FBF8F2` | `#1C1815` | Kart, panel |
| `foreground` | `#1F1A16` | `#F3ECE2` | Ana metin |
| `muted-foreground` | `#6F655B` | `#A39789` | İkincil metin |
| `primary` | `#C2573A` | `#E0714F` | Terrakota — ana aksiyon |
| `accent` | `#D9B98C` | `#C9A472` | Kum — vurgu |
| `border` | `#E2D8C9` | `#2F2823` | Çizgiler |

Açık tema saf beyaz **değildir**; göz yormayan krem/bej tonlarıdır.

## Yazı tipleri (hepsi Türkçe karakter destekli)

| Rol | Font | Değişken |
|-----|------|----------|
| Başlık / gösterim | **Bricolage Grotesque** | `font-display` |
| Arayüz metni | **Geist** | `font-sans` |
| Rakam / istatistik | **Geist Mono** | `font-mono` |
| Zarif vurgu (italik) | **Instrument Serif** | `font-serif` |

## İlkeler

1. **Sade:** Gereksiz açıklama metni yok. Ekran kendini anlatır; ikon + kısa etiket.
2. **Sakin hareket:** Animasyonlar anlam taşır (giriş, geçiş, geri bildirim), süs için
   sürekli hareket etmez. Arka plan animasyonları yavaş ve düşük kontrastlıdır.
3. **Beklemek sıkıcı değil:** Yükleme ekranlarında marka animasyonu ve iskelet (skeleton)
   kartlar; boş spinner kullanılmaz.
4. **Erişilebilirlik:** `prefers-reduced-motion` açıksa animasyonlar kısalır/kapanır.
   Metin kontrastı en az WCAG AA.
5. **Mobil ayrı tasarlanır:** Masaüstü küçültülmüş hâli değil; alt menü, tam ekran
   sayfalar, alttan açılan paneller (bottom sheet), başparmak erişimine uygun butonlar.

## Animasyon değerleri

Tek kaynak: [`src/theme/motion.ts`](../src/theme/motion.ts)

| Ad | Değer | Kullanım |
|----|-------|----------|
| `ease.out` | `[0.22, 1, 0.36, 1]` | Giriş animasyonları |
| `ease.inOut` | `[0.65, 0, 0.35, 1]` | Sayfa geçişleri |
| `spring.soft` | stiffness 260, damping 30 | Kart, modal |
| `duration.fast / base / slow` | 0.18 / 0.35 / 0.7 sn | — |

## 21st.dev / shadcn bileşenleri ekleme

Proje shadcn uyumludur (`components.json`). Bir bileşen eklemek için:

```bash
npx shadcn@latest add "<21st.dev bileşen linki>"
```

Eklenen bileşen otomatik olarak `tokens.css` renklerini kullanır. Bileşen içinde sabit
renk varsa token'a çevrilmelidir.

## Avatarlar
- `src/components/avatars/presets.ts` — 15 karakter (Kahve, Zeytin, Simit, Nar, Fındık, Lokum, Badem, Pamuk, Bal, Tarçın, Karamel, Limon, Çay, İncir, Kayısı)
- Çizim `avatar-art.tsx` içinde; ten/saç/zemin renkleri `--av-*` token'larından
- Yeni avatar eklemek: `AVATARS` dizisine bir satır (saç modeli, gözler, ağız, aksesuarlar)

## Diğer token grupları
- `--sky-*`, `--sun`, `--moon` → gece/gündüz düğmesi
- `--file-*` → dosya türü rozetleri (PDF, XLS, ZIP…)

## İmza animasyonlar
- Giriş: Kapadokya sahnesi (peribacaları, balonlar, batan güneş)
- Gece/gündüz düğmesi: gece perdesi kayar, ay doğar
- Mobil alt menü: sürüklenebilir "boncuk"
- Tamamlanan iş: elle karalanmış üstü çizili yazı (`Scribble`)
- Profil kapsülü: tıklanınca menüye dönüşür
