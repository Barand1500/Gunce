# 02 — Roller ve Yetkiler

Üç rol vardır. Şubeler ve kullanıcılar patron tarafından eklenip çıkarılabilir.

| Rol | Kod | Kapsam |
|-----|-----|--------|
| Patron | `OWNER` | Tüm şirket |
| Şube Müdürü | `MANAGER` | Kendi şubesi |
| Çalışan | `EMPLOYEE` | Kendisi + ortak alanlar |

## Yetki matrisi

| İşlem | Patron | Müdür | Çalışan |
|-------|:-----:|:-----:|:-------:|
| Patron paneli (tüm şirket) | ✅ | — | — |
| Şube paneli | ✅ | ✅ (kendi şubesi) | — |
| Kendi paneli ("Bugünüm") | ✅ | ✅ | ✅ |
| Günlük rapor yazma | ✅ | ✅ | ✅ |
| Başkasının raporunu görme | ✅ | ✅ (şubesi) | Ortak akışta görünenler |
| Rapora yorum / onay / düzeltme isteme | ✅ | ✅ (şubesi) | Yorum |
| Proje oluşturma / düzenleme | ✅ | ✅ (şubesi) | — |
| Görev atama | ✅ | ✅ (şubesi) | Kendine |
| Kullanıcı ekleme / çıkarma | ✅ | Şubesine çalışan | — |
| Şube ekleme / kapatma | ✅ | — | — |
| SMTP, hatırlatma, depolama ayarları | ✅ | — | — |
| Toplu dosya temizleme | ✅ | — | — |
| "Onun gözünden bak" (bakış modu) | ✅ (patron olmayanlar) | — | — |
| Boşta kalınca kilit süresi | ✅ | — | — |
| Kendi profili, şifresi, oturumları | ✅ | ✅ | ✅ (unvan hariç) |

## Kurallar

- Yetki kontrolü **her zaman sunucuda** yapılır; arayüzde gizlemek yalnızca kolaylıktır.
- Kontrol tek bir yerden yönetilir: `src/server/auth/permissions.ts` (Aşama 1).
- Patron hesabı silinemez; en az bir `OWNER` her zaman bulunur.
- Unvanı yalnızca patron değiştirir; herkes kendi adını, telefonunu ve avatarını değiştirebilir.

## Görünürlük (kim neyi görür)

Veri tarayıcıya gitmeden **sunucuda** süzülür (`src/server/scope.ts`, düzey `scopeLevel()` —
`src/server/auth/permissions.ts`). Görülmeyen kayıt sayfanın verisine hiç girmez; adresi elle yazılan
görülmeyen proje "bulunamadı" (Güni) ekranına düşer, varlığı da belli olmaz.

| Alan | Patron (`all`) | Şube müdürü (`branch`) | Çalışan (`self`) |
|------|:---:|:---:|:---:|
| Genel bakış | Şirket paneli | Şube paneli (şubesinin kişileri, projeleri, görevleri) | **"Bugünüm"**: kendi raporu, görevleri, çizelgesi, projeleri, serisi |
| Projeler | Hepsi | Şubesinin projeleri + üyesi olduğu her proje | Üyesi olduğu ya da görevi bulunan projeler |
| Görevler panosu | Hepsi | Şubesinin projeleri + şube kişilerine atananlar | **Yalnızca kendine atananlar** |
| Proje sayfasındaki görevler | Hepsi | Hepsi | Projesinin tüm görevleri **salt okunur**; düzenleme yalnızca kendi görevinde (`canEditTask`) |
| Görev atama | Herkese | Şubesine | Yalnızca kendine |
| Raporlar (performans, onay) | Hepsi | Şubesi | Yalnızca kendi raporları |
| Ortak akış | Hepsi | Şubesi | Şubesinin akışı; **başkasının onay durumu gizli**, görmediği proje etiketleri düşer |
| Hızlı onay, Canlı takip | ✅ | ✅ (şubesi) | — |
| Çizelge | Yazılım ekibi | Şubesi | Yalnızca kendisi |
| Ekip | Herkesin izi | Şubesinin izi | Kişi rehberi (ad, unvan, durum); iz haritası yalnızca kendisinin |
| Kişi profili | Tam | Şubesinde tam | Başkasında yalnızca kimlik, ortak projeler, teşekkürler |
| Dosyalar | Hepsi | Görebildiği projeler + şube kişilerinin projesiz dosyaları | Kendi yüklemeleri + projelerinin klasörleri |
| Sohbet | Üyesi olduğu konuşmalar | Üyesi olduğu konuşmalar | Üyesi olduğu konuşmalar |
| Çevrimiçi durum | Ekran ve ayrıntı | Ekran ve ayrıntı | Yalnızca çevrimiçi/uzakta (ve Mola odası) |
| Bildirimler | Ekip olayları | Ekip olayları | Kendi raporu, yorumları, teslimi yaklaşan görevleri |
| İşlem geçmişi | ✅ | — | — |

Kabuk verisi de (Günü kapat, Güni, kenar çubuğu, arama) aynı kapsamla gelir: çalışanın tarayıcısına
başkasının görevi, raporu ya da "kim rapor girmedi" bilgisi gönderilmez.
TODO(Aşama 3-4): aynı kurallar Prisma sorgularının `where` koşullarına taşınacak.

## Bakış modu ("X'in gözünden bak")

Patron, bir çalışanın ya da müdürün uygulamayı nasıl gördüğünü anlamak için onun gözünden bakabilir.

- **Yalnızca `OWNER`** açabilir; **başka bir patronun** gözünden bakılamaz, kendi gözünden de.
  Pasif kullanıcıya bakılamaz. Bakış modundayken ikinci bir bakış açılamaz.
- Better Auth **admin eklentisinin** "impersonation" özelliğiyle çalışır: oturum **1 saat** sürer,
  patronun kendi oturumu kenarda bekler ve "Çık" deyince geri gelir.
- **Sadece bakılır, hiçbir şey yazılmaz.** Sunucu tarafında `viewOnlyBlock()`
  (`src/server/auth/session.ts`) her yazma işleminin başında çağrılır (profil, şifre, oturum kapatma,
  davet…). Arayüzde rapor gönderme, sohbete yazma gibi düğmeler "Bakış modundasın" uyarısı verir
  (`useViewOnly`). Ayarlar zaten yalnızca patrona açık olduğundan bakış modunda erişilemez.
- Her sayfanın tepesinde ince bir şerit durur: "Ahmet olarak görüyorsun · Sadece bakıyorsun · Çık".
- Başlangıç ve bitiş işlem geçmişine yazılır ("bakış modunu açtı / kapattı").
  TODO(Aşama 7): işlem geçmişi veritabanına taşınınca bu kayıt da sunucuda tutulacak.
- Bakış modunda oturumlar listesinde bu geçici oturum görünmez; boşta kalınca kilit çalışmaz.
- Bakış modunda kişinin **özel yazışmaları (DM) sunucudan hiç gönderilmez**; yalnızca grup konuşmaları görünür.
