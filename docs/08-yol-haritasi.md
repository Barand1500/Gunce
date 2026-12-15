# 08 — Yol Haritası

Hedef: **1 Ocak 2027** canlıya geçiş.

Durum: ✅ bitti · 🔄 sürüyor · ⏳ sırada

## Aşama 0 — Temel ✅
- ✅ Gereksinim analizi ve dokümantasyon (`docs/`)
- ✅ Next.js iskeleti, klasör yapısı
- ✅ Tasarım sistemi: renk token'ları, fontlar, animasyon değerleri, açık/koyu tema
- ✅ Marka: Günce adı, animasyonlu logo, açılış (splash) animasyonu
- ✅ Giriş ekranı arayüzü (masaüstü + mobil), e-posta kodu ile giriş arayüzü
- ✅ GitHub reposuna ilk gönderim

## Aşama 1 — Kimlik ve organizasyon ⏳
- Prisma + MySQL kurulumu, ilk şema
- Better Auth: e-posta+şifre, e-posta kodu (OTP), şifre sıfırlama
- Roller, şubeler, kullanıcı yönetimi, yetki katmanı
- SMTP altyapısı (Nodemailer) + e-posta şablonları

## Aşama 2 — Arayüz (örnek veriyle) ✅
> Veritabanı sunucuya geçişte bağlanacak. Şimdilik tüm ekranlar `src/server/mock` örnek verisiyle çalışır.
- ✅ Masaüstü: daraltılabilir yan menü, üst bar, komut paleti (Ctrl+K), bildirim paneli
- ✅ Mobil: alt menü + ortada "Rapor yaz" düğmesi, sürüklenerek kapanan alt paneller
- ✅ Patron paneli: Asistan içgörüleri, istatistikler, haftalık grafik, bugün kim raporladı, projeler
- ✅ Akış: gün gün raporlar, Onayla / Düzeltme iste / tepki / yorum, kişi ve durum filtresi
- ✅ Rapor yazma: sürükle-bırak, Ctrl+V ile ekran görüntüsü, video/dosya, boyut sınırı
- ✅ Projeler: liste + detay (aşama çizelgesi, görevler, aktiviteler)
- ✅ Görevler: sürükle-bırak kanban, filtreler, görev detayı
- ✅ Ayarlar arayüzü: SMTP, hatırlatmalar, otomatik raporlar, depolama, şubeler
- ✅ Kişiye özel hatırlatma kartı, iskelet yükleme ekranları, sayfa geçişleri

## Aşama 2.5 — Ekip ve eğlence (örnek veriyle) ✅
- Hazır avatarlar ve profil kapsülü, gece/gündüz düğmesi, boncuklu mobil menü
- Sohbet, canlı takip, çizelge, dosyalar, mola odası
- Görev panosu yenilendi; panelde "Yaklaşan işler"; girişte Kapadokya sahnesi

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
- Gerçek zamanlı katman (SSE/WebSocket): sohbet, canlı takip, çok oyunculu oyunlar
- PWA (telefona kurulum), performans ve güvenlik kontrolü
- **Görüntülü görüşme için TURN:** Cloudflare Realtime TURN (aylık ilk 1.000 GB ücretsiz, sonrası GB başına $0,05). Sunucu her görüşmeye kısa ömürlü kimlik üretir; doğrudan bağlantı olmazsa otomatik devreye girer. 5-6 kişiyi aşan toplantılar için aynı hesaptaki SFU.
- CloudPanel deploy, ilk kullanıcıların oluşturulması

## Sıradakiler (kullanıcı onaylı, 2026-12-14)
1. ✅ **Toplantı odası** — yapıldı; ekran paylaşımı, sesli görüşme, davet/çağırma, yönetici kontrolleri
2. ✅ **Günü kapat** — çizelge + kapanan görevlerden otomatik rapor taslağı
3. ✅ **Görevlere kontrol listesi, yorum ve dosya** + tekrarlayan işler
4. ✅ **İşlem geçmişi** — kim neyi ne zaman değiştirdi
5. ✅ **Tasarım turu** — Özet, Sürüm notları, Odak modu, Güni (rehber + asistan), bildirim merkezi, gizlenebilir menü, Ayarlar yeniden düzen, rapor defteri
6. ✅ **Giriş yolculuğu ekranları** — Şifremi unuttum, Davet (mektup), İlk giriş karşılaması, Oturum bitti, Hesabım; Ayarlar ve Hesabım sitenin diliyle yeniden; sohbette süreli dosya + "Bak şuna" ekran kaydı; Teşekkür notu
7. ✅ **Kullanıcı girişleri ve güvenlik** — gerçek giriş (Better Auth), roller ve rol bazlı görünürlük, oturumlar, yeni cihaz bildirimi, boşta kilit, "Onun gözünden bak"
8. ✅ **Proje aşamaları ve gerçek ilerleme** — yüzde görevlerden hesaplanır, "neye göre" açıklaması
9. ⏳ **Modüller** — patron şirkete göre bölümleri açıp kapatır (Mola, Canlı takip, Toplantı…)
10. ⏳ **Raporu Günce yazsın** — günün olaylarından rapor taslağı; kişi kabul eder, düzenler ya da kendisi yazar
11. ⏳ **Manzaran** — giriş ekranındaki sahne kişiye özel: Nevşehir, Antalya, New York, İstanbul

## Ürün olarak satış (kullanıcı onaylı, 2026-12-15)
Günce başka şirketlere de satılacak: fikirler tek bir şirkete göre değil, her ekibe göre düşünülür.
- **5 dakikada kurulum** (sonra yapılacak): şirket adı, şubeler ve ekipler müşterinin kendisi tarafından tanımlanır (Nevşehir/Antalya koddan çıkar); davet linki WhatsApp'tan paylaşılır; WhatsApp grubu dışa aktarımı, Excel ve Trello'dan içe aktarma ("yapılır", "halledelim" satırlarından görev taslağı)
- **Çok şirketli yapı:** her şirketin verisi tamamen ayrı (satışın asıl altyapısı)
- **Görünürlük aynası (KVKK):** çalışan, yöneticinin kendisi hakkında ne gördüğünü ve kimin "onun gözünden baktığını" görür; Canlı takip ve ekran kaydı için ayrı aydınlatma ve onay
- **Müşteri penceresi:** girişsiz link; müşteri proje aşamalarını, ilerlemeyi ve sürüm notlarını görür
- **Okunan rapor:** "Takıldığım bir şey var mı?" satırı ilgili kişiye iş olarak düşer; gerisi haftalık özete; yazan okunduğunu görür
- **Adil değerlendirme dönemi:** üç ayda bir, kişinin gerçek iziyle önceden dolan değerlendirme; önce kişi kendini değerlendirir

### Tasarım fikir havuzu (onay bekliyor)
- Görev bitince "BİTTİ" damgası + konfeti
- Rapor serisi 🔥 rozeti (kâğıt uçaktan sonra)
- Günü kapatınca gün batımı, günün ilk girişinde gün doğumu
- Proje teslim kutlaması, `?` ile kısayol rehberi
