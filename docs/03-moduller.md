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
