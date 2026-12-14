# 01 — Proje Tanımı

## Sorun

- Patron Antalya'da, yazılım ekibi Nevşehir'de.
- Patron "ne yapıldı, hangi projede neredeyiz" sorusunun cevabını görmek için ekibin
  bilgisayarlarına AnyDesk ile bağlanıyor. Bu iki taraf için de yorucu ve dağınık.
- Görev dağılımı, geri bildirim ve günlük ilerleme tek bir yerde tutulmuyor.

## Amaç

Ekibin yaptığı işi **kendisinin kolayca kaydettiği**, patronun **tek bakışta gördüğü** ve
**oradan geri dönüş yapabildiği** sade, hızlı ve etkileyici bir web uygulaması.

## Temel akış

```
Çalışan              → "Bugün ne yaptım" raporu + ekran görüntüsü / kayıt / dosya
Patron / Müdür       → Raporu görür → yorum / onay / düzeltme isteği
Çalışan              → Bildirim alır → sabah açınca görevlerini ve geri dönüşleri görür
Sistem (Asistan)     → İstatistiklerden kısa içgörüler çıkarır, hatırlatmaları yönetir
```

## Kapsam

**Var (v1):** kullanıcı/şube yönetimi, projeler, görevler, günlük raporlar, dosya yükleme,
yorum ve onay akışı, bildirimler, hatırlatmalar, patron paneli, kural tabanlı asistan,
e-posta (SMTP) ayarları, depolama limitleri ve temizleme.

**Şimdilik yok:** Antalya satış modülü (şube tanımlı ama modül kapalı), harici yapay zekâ
API'leri, şubeler arası performans karşılaştırması.

## Hedef

- Canlıya geçiş: **1 Ocak 2027** — şirket bu tarihten itibaren sistemi kullanmaya başlar.
- Dil: Türkçe. Platform: web (masaüstü + mobil için ayrı tasarlanmış arayüzler, PWA).
