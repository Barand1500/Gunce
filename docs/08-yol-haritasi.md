# 08 — Yol Haritası

Hedef: **1 Ocak 2027** canlıya geçiş.

Durum: ✅ bitti · 🔄 sürüyor · ⏳ sırada

## Aşama 0 — Temel 🔄
- ✅ Gereksinim analizi ve dokümantasyon (`docs/`)
- ✅ Next.js iskeleti, klasör yapısı
- ✅ Tasarım sistemi: renk token'ları, fontlar, animasyon değerleri, açık/koyu tema
- ✅ Marka: Günce adı, animasyonlu logo, açılış (splash) animasyonu
- ✅ Giriş ekranı arayüzü (masaüstü + mobil), e-posta kodu ile giriş arayüzü
- ⏳ GitHub reposuna ilk gönderim

## Aşama 1 — Kimlik ve organizasyon ⏳
- Prisma + MySQL kurulumu, ilk şema
- Better Auth: e-posta+şifre, e-posta kodu (OTP), şifre sıfırlama
- Roller, şubeler, kullanıcı yönetimi, yetki katmanı
- SMTP altyapısı (Nodemailer) + e-posta şablonları

## Aşama 2 — Uygulama kabuğu ⏳
- Masaüstü: yan menü, üst bar, komut paleti (Ctrl+K)
- Mobil: alt menü, tam ekran sayfalar, bottom sheet
- Bildirim merkezi iskeleti, iskelet (skeleton) yükleme ekranları

## Aşama 3 — Günlük raporlar ⏳
- Rapor yazma, ortak akış
- Dosya yükleme (resim/video/dosya), sürükle-bırak, Ctrl+V ile yapıştırma

## Aşama 4 — Projeler ve görevler ⏳
- Proje listesi ve detay (zaman akışı)
- Görevler, kanban (sürükle-bırak), mobil swipe görünümü

## Aşama 5 — Geri bildirim ve bildirimler ⏳
- Yorum, Onayla / Düzeltme iste / Tepki
- Anlık bildirimler, hatırlatma modalı

## Aşama 6 — Patron paneli ve Asistan ⏳
- Panel kartları, grafikler
- Kural tabanlı içgörüler, kişisel karşılama

## Aşama 7 — Ayarlar ⏳
- SMTP ayarları + test e-postası
- Hatırlatma ve otomatik rapor ayarları (cron)
- Depolama limitleri, kullanım göstergesi, toplu temizleme

## Aşama 8 — Canlıya geçiş ⏳
- PWA (telefona kurulum), performans ve güvenlik kontrolü
- CloudPanel deploy, ilk kullanıcıların oluşturulması
