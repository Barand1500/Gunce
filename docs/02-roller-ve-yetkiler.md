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

## Kurallar

- Yetki kontrolü **her zaman sunucuda** yapılır; arayüzde gizlemek yalnızca kolaylıktır.
- Kontrol tek bir yerden yönetilir: `src/server/auth/permissions.ts` (Aşama 1).
- Patron hesabı silinemez; en az bir `OWNER` her zaman bulunur.
