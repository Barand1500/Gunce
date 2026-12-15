# 03 — Modüller

Her modül kodda `src/features/<modül>` altında yaşar.

## 1. Kimlik doğrulama — `auth`
- E-posta + şifre ile giriş.
- **Hızlı giriş:** e-postaya gelen 6 haneli kod ile şifresiz giriş.
- Şifremi unuttum (e-posta kodu ile sıfırlama), "beni hatırla", oturum yönetimi.
- Animasyonlu giriş ekranı + açılış (splash) animasyonu.

## 2. Organizasyon — `organization`
- Şube ekle / kapat (Antalya şimdilik kapalı modda).
- Kullanıcı ekle / çıkar, rol ata, şubeye bağla. Davet e-postası.

## 3. Projeler — `projects`
- Ad, müşteri, açıklama, renk/ikon, başlangıç & teslim tarihi.
- Aşamalar (milestone), ilerleme yüzdesi, durum (planlama / sürüyor / beklemede / bitti).
- Proje sayfası: zaman akışı — "en son ne yapıldı" her zaman en üstte.
- **İlerleme saklanmaz, görevlerden hesaplanır** (`src/features/projects/progress.ts`, sunucu ve istemci aynı fonksiyon):
  - Yüzde = *Tamamlandı* görev / projenin tüm görevleri. *İncelemede* ayrıca gösterilir ama sayılmaz; böylece cümle ile sayı hep aynı şeyi söyler ("34 görevden 23'ü bitti · 4 incelemede").
  - Görevi olmayan projenin yüzdesi yoktur ("Henüz görev yok", halka boş). Teslim edilmiş (*Tamamlandı* durumlu) proje %100 sayılır.
  - Halkaya gelince/dokununca açılan panel: cümle, durum şeridi, her aşamanın kendi ilerlemesi (x/y) ve aşamasız görevler.
- **Aşamalar**: sırası listedeki sıradır. Kim yönetir: patron ve projenin şubesindeki müdür (yetki sunucuda, `canManageProject`); çalışan salt okunur, yalnızca kendi görevini işaretleyebilir. Teslim edilen projede ve bakış modunda kimse düzenlemez.
  - Proje sayfasında yerinde: ekle, yeniden adlandır, tarih değiştir, sil (geri alınabilir), sürükleyerek ya da ok düğmeleriyle sırala.
  - Aşaması olmayan projede "şablondan başlat": Yazılım (Analiz → Tasarım → Geliştirme → Test → Yayın), Web sitesi (Keşif → Tasarım → İçerik → Geliştirme → Yayın), Mobil uygulama (MVP → Beta → Mağaza hazırlığı → Yayın). Tarihler proje süresine eşit yayılır. Yeni proje formunda da isteğe bağlı şablon adımı var.
  - Görev bir aşamaya bağlanır (`Task.milestoneId`, görev formunda "Aşama"). Proje sayfası görevleri aşama aşama gruplar; aşamaya dokununca görevler süzülür.
  - Aşama, görevlerinin hepsi bitince **kendiliğinden** tamamlanır (tarih: son biten görev). Yönetici elle "tamamlandı say" diyebilir — açık görev kaldıysa "N görev hâlâ açık" notu görünür — ya da "yeniden aç"abilir; yeniden açılan aşama ancak sonradan bir görevi bitince tekrar kendiliğinden kapanır. Görevi olmayan aşama yalnızca elle tamamlanır.
  - Çizgide durumlar: bitti / sıradaki / ileride / gecikti (tarihi geçmiş ve bitmemiş, uyarı tonunda). Sıradaki aşamanın görev ilerlemesi noktasının çevresinde ve ona giden çizgide görünür.
  - Tatlı anlar: oturumda tamamlanan aşamaya mühür basılır, çizgi bir sonrakine akar; proje %100'e ilk ulaştığında bir kez konfeti ve Güni ("Teslim edildi yap").

## 4. Görevler — `tasks`
- Başlık, açıklama, atanan kişi, proje, öncelik, bitiş tarihi, etiketler.
- Kanban panosu (Yapılacak / Yapılıyor / İncelemede / Bitti), sürükle-bırak.
- Mobilde kaydırmalı (swipe) kart görünümü.

## 5. Günlük rapor — `reports`
- "Bugün ne yaptım": metin + ilgili proje/görev bağlantısı.
- Ek: ekran görüntüsü, ekran kaydı (video), dosya. Sürükle-bırak ve yapıştırma (Ctrl+V).
- Ortak akış (feed): ekibin günü tek ekranda.

## 6. Geri bildirim — `feedback`
- Rapora / göreve yorum.
- Tek tık aksiyonlar: **Onayla**, **Düzeltme iste**, **Harika** (tepki).
- Düzeltme isteği otomatik olarak göreve dönüşebilir.

## 7. Bildirimler — `notifications`
- Uygulama içi bildirim merkezi (anlık).
- Kişiye özel **hatırlatma modalı** (ör. "Bugünkü raporunu henüz girmedin").
- İsteğe bağlı e-posta bildirimi.

## 8. Patron paneli — `dashboard`
- Bugün kim ne yaptı, rapor girmeyenler, aktif projeler, geciken görevler.
- Haftalık/aylık grafikler, kişi ve proje bazında aktivite.

## 9. Asistan — `assistant`
Harici API kullanmayan, **kural tabanlı** içgörü motoru. Örnekler:
- "X projesi 6 gündür güncellenmedi."
- "Bu hafta en çok görev kapatan: Ayşe (12)."
- "Bugün 2 kişi rapor girmedi."
- Çalışan girişinde kişisel karşılama: "Günaydın Ahmet, bugün 3 görevin var."

## 10. Ayarlar — `settings` (yalnızca patron)
- **SMTP:** sunucu, port, kullanıcı, şifre, gönderen adı — test e-postası gönder.
- **Hatırlatmalar:** aç/kapat, saat, günler, kanal (uygulama içi / e-posta).
- **Otomatik raporlar:** günlük/haftalık özet e-postası, alıcılar.
- **Depolama:** dosya başına limit, video limiti, toplam kota, kullanım göstergesi;
  tarihe/türe göre **toplu temizleme** (resim/video silme).

## 11. Sohbet — `chat`
- Patron ↔ çalışan birebir ve ekip grubu yazışması (WhatsApp benzeri)
- Okundu bilgisi, hazır yanıtlar, görsel ekleme
- Gerçek zamanlı iletim: Aşama 8'de SSE/WebSocket

## 12. Canlı takip — `live` (patron, şube müdürü)
- Kim Günce'nin hangi ekranında, ne yapıyor (yalnızca uygulama içi; bilgisayara erişim yok)
- Ofis haritası (avatarlar ekranlar arasında geçer), son hareketler, günün çizelgesi
- Şu an simülasyon; gerçekte her sayfa geçişi sunucuya bildirilecek

## 13. Çizelge — `schedule`
- Kişi × saat zaman çizelgesi (odak, toplantı, inceleme, mola, destek)
- Masaüstünde yakınlaştırılabilir ızgara, mobilde kişi başı ajanda

## 14. Dosyalar — `files`
- Proje klasörleri (cam klasör), tüm yüklemeler, dosya türü simgeleri
- Depolama kullanımı, çoklu seçip silme

## 15. Mola odası — `mola`
- Balon patlatma, XOX düellosu, refleks, öğle yemeği sıralaması
- Skor tabloları; çok oyunculu mod sunucuda gerçek zamanlı bağlantıyla

## 16. Profil ve avatar
- 15 hazır avatar (SVG, renkleri token'lardan); profil menüsünden veya Ayarlar › Profil'den seçilir

## 17. Hızlı onay — `review` (patron, şube müdürü)
- Bekleyen raporlar kart destesi olarak gelir; mobilde kaydırarak karar verilir
- Sağa: Onayla · Sola: Düzeltme iste (isteğe bağlı not, hazır notlar) · Yukarı: Sonra bak
- Geri al, butonlar ve klavye kısayolları (← → ↑, Z); karta dokununca detay

## 18. Ekip ve Günce izi — `team`
- Ekip listesi; her kişinin profili (`/ekip/[id]`)
- Günce izi: son 26 haftanın günlük ısı haritası (rapor + tamamlanan görev), seri ve en uzun seri
- Verimli saatler: haftanın günü × 2 saatlik dilim; rapor ve görev kapanış saatlerinden hesaplanır

## 19. Toplantı odası — `meet`
- Herkes başlatır, başlatan yönetici olur (sustur, çıkar, kilitle, paylaşım izni, kayıt, herkes için bitir, devret)
- Ses (gürültü/yankı bastırma), isteğe bağlı kamera (varsayılan avatar modu), ekran paylaşımı + lazer/kalem
- Davet: uygulama içi çağrı kartı (zil), sohbete bağlantı, e-posta (SMTP bağlanınca), bağlantı kopyala
- Uçan tepkiler, el kaldırma, toplantı sohbeti, küçük pencere (sayfa değişince sürer), sohbetten hızlı sesli arama
- Altyapı: WebRTC mesh + Next route handler'larıyla SSE sinyal (`/api/meet`); TURN için `NEXT_PUBLIC_TURN_*`

## 20. Özet — `recap` (patron, şube müdürü)
- Panelde "Özetiniz hazır ✨" kartı; Bu hafta / Bu ay / Son 30 gün
- Hikâye görünümü (9 sahne): biten işler, en yoğun gün, dönemin yıldızı, Nevşehir–Antalya, seri, kapanış

## 21. Sürüm notları — `releases`
- Biten işlerden tek tıkla not; Yeni / İyileştirme / Düzeltme ayrımı, sürüm numarası otomatik artar
- Elle madde ve müşteriye kısa not eklenebilir; "Müşteriye" / "Teknik" dil; kopyala veya sohbete gönder

## 22. Odak modu — `focus`
- Profil menüsünden; süre fare tekerleğiyle (5 dk – 180 dk, ∞) ayarlanır
- Açıkken bildirimler, hatırlatma ve toplantı zili susar; ekip kişiyi 🎧 ile görür

## 23. Güni — `guni`, `tour`
- İlk girişte adım adım rehber tur (rol ve ekrana göre); profil menüsünden / Ctrl K ile yeniden
- Üst barda asistan: hazır sorular + serbest yazı, cevaplar şimdilik kural tabanlı (`brain.ts` → ileride yapay zekâ)
- Boş durumlar, 404 ve hata sayfalarında Güni

## 24. Kabuk eklentileri
- Bildirim merkezi: okundu/okunmadı, tümünü okundu say, kaldır + geri al, gün gruplaması
- Sol menü: Tam / Dar / Gizli; tutamaktan sürükle, sol kenardan çağır, Ctrl B
- Kenar widget'ı (tekerlekle çevrilir): çevrimiçi, saat + hava (şehir seçilir), Sıradaki, Görevlerim, mesai, günün falı
- Rapor yazma defter sayfası; gönderince kâğıt uçak animasyonu
