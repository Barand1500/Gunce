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
