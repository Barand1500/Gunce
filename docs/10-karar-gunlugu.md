# 10 — Karar Günlüğü

| Tarih | Karar | Neden |
|-------|-------|-------|
| 2026-12-14 | Web uygulaması (masaüstü programı değil) | İki şehir aynı veriye erişecek; patron telefondan da bakacak |
| 2026-12-14 | Next.js + React + TypeScript | Tek proje, tek deploy; React ekosistemi ve 21st.dev uyumu |
| 2026-12-14 | Docker yok; CloudPanel Node.js sitesi + PM2 + git | Sunucuda root yok; kullanıcı tercihi |
| 2026-12-14 | MySQL/MariaDB + Prisma | CloudPanel'de hazır |
| 2026-12-14 | Ad: **Günce** | "Günlük" anlamı; "bugün ne yaptık" fikrine birebir uyuyor |
| 2026-12-14 | Palet: Kapadokya Gün Batımı, tek dosyada token | Gelecekte renklerin tek yerden değişebilmesi |
| 2026-12-14 | Açık tema krem/bej (saf beyaz değil) | Göz yormaması |
| 2026-12-14 | Antalya satış modülü şimdilik kapalı | Sistem önce Nevşehir yazılım ekibi ↔ yönetim bağlantısı için |
| 2026-12-14 | Asistan kural tabanlı, harici API yok | Maliyet ve gizlilik; istatistik üstünden yeterli |
| 2026-12-14 | Giriş: e-posta+şifre + e-posta kodu ile hızlı giriş | Kullanıcı isteği |
| 2026-12-14 | Veritabanı sunucuya geçişte; o zamana kadar örnek veri | Önce arayüz; yerelde MySQL kurulmayacak |
| 2026-12-14 | Kanban için @dnd-kit, istemci durumu için zustand | Hafif, erişilebilir (klavye/dokunmatik), React 19 uyumlu |
| 2026-12-14 | Sunucu saat dilimi Europe/Istanbul (`TZ`) | "Bugün" hesapları gece yarısına göre yapılıyor |
| 2026-12-14 | Avatarlar: hazır SVG set (fotoğraf yükleme yok) | Tutarlı, sevimli görünüm; depolama gerektirmez; renkler token'dan |
| 2026-12-14 | Canlı takip yalnızca uygulama içi ekranları gösterir | AnyDesk yerine; çalışanın bilgisayarına erişim yok |
| 2026-12-14 | Sohbet/canlı/oyun gerçek zamanlılığı Aşama 8'de | Şimdilik istemcide simülasyon; arayüz değişmeden bağlanacak |
| 2026-12-14 | Hızlı onay ayrı sayfa (`/onay`), kaydırmalı kartlar | Akıştaki onay korunur; patron mobilde toplu kontrolü hızlı yapar |
| 2026-12-14 | Günce izi: hafta sonları seriyi bozmaz | Hafta sonu çalışmayan kişi cezalandırılmasın |
| 2026-12-14 | Sayfa başlıkları kaldırıldı; açıklama üst barda ekmek kırıntısının altında (`nav.ts` → `desc`) | Tekrarı önlemek; mobilde içeriğin başında kısa giriş |
| 2026-12-14 | 5 hayvan avatarı (Tilki, Tekir, Ayıcık, Baykuş, Panda), toplam 20 | Daha fazla seçenek; yine SVG ve token renkleri |
| 2026-12-14 | Sohbet grupları, sabitleme ve hazır yanıtlar şimdilik tarayıcıda (localStorage) | Veritabanı Aşama 1'de; arayüz aynı kalacak |
| 2026-12-14 | Toplantı: WebRTC mesh, sinyal Next route handler + SSE, bellek içi hub | Docker/root yok, tek PM2 süreci; ~8 kişiye kadar yeterli, gerekirse LiveKit'e geçilir |
| 2026-12-14 | Akış "gazete" tasarımı denendi, geri alındı | Alışılmış düzeni bozan büyük değişiklikler yerine küçük, tatlı anlar (kâğıt uçak gibi) tercih ediliyor |
| 2026-12-14 | Ayarlar: kutusuz, dergi düzeni (numaralı içindekiler, ince çizgiler) | "Kutu içinde kutu" görünümü istenmedi |
| 2026-12-14 | Güni asistan kural tabanlı; `brain.ts` tek giriş noktası | İleride yapay zekâ servisi aynı yerden bağlanacak |
| 2026-12-14 | Hava durumu için Open-Meteo (anahtarsız), yalnızca şehir konumu gider | Kişisel veri gönderilmez |
| 2026-12-14 | Odak rengi sıcak kahve tonu (`--focus`) | Mor/mavi uygulamanın paletine uymadı |
| 2026-12-15 | Kimlik: Better Auth 1.7 + Prisma 7 (MySQL, mariadb sürücüsü) | Dokümandaki plan; e-posta kodu ve şifre yenileme eklentisi hazır, root/Docker gerektirmez |
| 2026-12-15 | Veritabanı yokken DEMO MODU: bellekte örnek kişiler, ortak şifre, hızlı giriş, kodlar ekranda | Yerelde MySQL yok; giriş akışları gerçek kodla denenebilsin. Canlıda veritabanı unutulursa demo kişileri açılmaz |
| 2026-12-15 | Kimse kendi hesabını açamaz; hesaplar davetle (tek kullanımlık, 7 gün) oluşur | Şirket içi uygulama; kaydı patron/müdür başlatır |
| 2026-12-15 | Davet kodu tabloda yalnızca SHA-256 özetiyle; demo modunda link HMAC ile imzalı | Link sızsa bile veritabanından kod okunamaz; demo'da kimse kendine "müdür" daveti uyduramaz |
| 2026-12-15 | `?as=` ile kimlik değiştirme kaldırıldı | Kimlik yalnızca oturumdan; test için farklı tarayıcı/gizli pencere |
| 2026-12-15 | Oturum düşünce "Oturumun uykuya daldı" ekranı (`/api/oturum` çerezi temizler) | Süresi dolan oturumda döngüye girmeden nazik bir dönüş |
| 2026-12-15 | Giriş denemesi sınırı: e-posta+IP başına 5 dakikada 8 (Server Action) + Better Auth sınırlayıcısı (/api/auth) | Şifre deneme saldırılarına karşı |
| 2026-12-15 | "Bu cihazda kimler var": giriş ekranında son 5 hesap (yalnızca ad, e-posta, avatar; tarayıcıda) | Ortak bilgisayarda hızlı dönüş; şifre/çerez/belirteç tutulmaz, × ile unutulur |
| 2026-12-15 | Boşta kalınca kilit: süreyi patron seçer (15 dk–4 saat, Hiç), varsayılan 1 saat; 1 dk önce uyarı; toplantıda ve bakış modunda kapalı | Ortak ofis bilgisayarları; sekmeler ortak sayar. Şimdilik istemcide ve tarayıcı başına (ayarlar Aşama 7'de sunucuya) |
| 2026-12-15 | Yeni cihaz bildirimi: httpOnly cihaz çerezi, tabloda yalnızca SHA-256 özeti; ilk cihaz sessiz | Hesabı ele geçirilen kişi fark etsin; IP'ye bağlı değil (mobil ağda IP sürekli değişir) |
| 2026-12-15 | Oturumlar listesi Better Auth iç adaptöründen; tarayıcıya belirteç gönderilmez, yalnızca kimlik | `listSessions` uç noktası taze oturum istiyor ve belirteçleri döndürüyor |
| 2026-12-15 | Bakış modu: Better Auth admin eklentisi (impersonation), yalnızca patron, patrona bakılamaz, 1 saat, salt okunur | Patron çalışanın ekranını görüp yardım edebilsin; yazma `viewOnlyBlock()` ile sunucuda engellenir, iz işlem geçmişine düşer |
| 2026-12-15 | Görünürlük sunucuda süzülür (`scope.ts`): patron her şey, müdür şubesi, çalışan yalnızca kendi görevleri ve üyesi olduğu projeler | Arayüzde gizlemek yetmez; görülmeyen veri tarayıcıya hiç gitmemeli |
| 2026-12-15 | Çalışan, projesinin diğer görevlerini proje sayfasında salt okunur görür; panoda yalnızca kendi işleri | Birlikte çalışan kişi kimin neyle uğraştığını bilsin, ama panosu kendi işiyle sade kalsın |
| 2026-12-15 | Ortak akış çalışana açık ama başkasının onay/düzeltme durumu gizli | "Düzeltme istendi" kişiyle yönetici arasında kalsın |
| 2026-12-15 | Çalışanın Genel bakışı "Bugünüm": kendi raporu, görevleri, çizelgesi, projeleri | Ekip geneli bilgiler (kim rapor girmedi, ekip istatistikleri) yöneticiye özel |
| 2026-12-15 | Bakış modunda DM'ler sunucudan gönderilmez | Patron başkasının gözünden bakarken özel yazışmalar özel kalsın |
| 2026-12-15 | Proje ilerlemesi saklanmaz; biten görev / tüm görevler olarak hesaplanır, tek saf fonksiyon (`progress.ts`) sunucu ve istemcide | Elle girilen "%68" neye göre olduğu belli olmayan bir sayıydı; artık her yüzdenin yanında "N görevden M'si bitti" cümlesi var |
| 2026-12-15 | İlerlemede yalnızca "Tamamlandı" sayılır; "İncelemede" ayrıca gösterilir | Cümle ile sayı çelişmesin; iş, onaylanınca biter |
| 2026-12-15 | Görevi olmayan projede yüzde yok ("Henüz görev yok"); teslim edilen proje %100 | Aşamalardan tahmin yürütmek yanıltıcı; sıfır görev %0 değil, "henüz ölçülemiyor" demek |
| 2026-12-15 | Aşama görevlerinden kendiliğinden tamamlanır; yönetici elle tamamlayabilir ya da yeniden açabilir (`doneAt`, `reopened`) | Çoğu zaman kimsenin "aşama bitti" demesine gerek kalmasın; istisnalar (sözlü onay, iptal edilen iş) için elle düzeltme |
| 2026-12-15 | Aşamaları patron ve projenin şubesindeki müdür yönetir; yetki sunucuda hesaplanır (`canManageProject`) | Çalışan planı görür ama değiştirmez. Not: proje yazmaları henüz istemcide; Server Action'a geçince aynı kontrol sunucuda uygulanacak |
| 2026-12-15 | Aşama şablonları: Yazılım, Web sitesi, Mobil uygulama; tarihler proje süresine eşit yayılır | Boş projede ilk adımı kolaylaştırmak; adlar ve tarihler sonra değişir |
