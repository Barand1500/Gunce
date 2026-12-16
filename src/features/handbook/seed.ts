import type { HbPage, HbRead, HbSection, HbSignature, HbVersion } from "./types";

/*
 * El kitabının hazır iskeleti. Yeni bir şirkette sayfa boş açılmasın diye gelir; içerik GENELDİR
 * (her şirket kendi kurallarını yazar). Demo modunda bunun üstüne birkaç okuma, imza ve eski sürüm eklenir.
 */

export const SKELETON_SECTIONS: HbSection[] = [
  { id: "hosgeldin", title: "Hoş geldin", emoji: "👋", order: 0 },
  { id: "nasil", title: "Nasıl çalışırız", emoji: "🧭", order: 1 },
  { id: "mesai", title: "Mesai ve izin", emoji: "⏰", order: 2 },
  { id: "araclar", title: "Araçlar ve hesaplar", emoji: "🧰", order: 3 },
  { id: "kime", title: "Kime ne sorulur", emoji: "🙋", order: 4 },
  { id: "sss", title: "Sık sorulanlar", emoji: "❓", order: 5 },
];

type PageSeed = {
  id: string;
  sectionId: string;
  title: string;
  body: string;
  required?: boolean;
  onboarding?: number;
  ownerId?: string;
  /** Kaç gün önce gözden geçirildi */
  reviewedDaysAgo?: number;
};

const PAGES: PageSeed[] = [
  {
    id: "buraya-hos-geldin",
    sectionId: "hosgeldin",
    title: "Buraya hoş geldin",
    onboarding: 1,
    ownerId: "u-owner",
    reviewedDaysAgo: 20,
    body: `Aramıza hoş geldin! Bu kitap, "burada işler nasıl yürür?" sorusunun cevabı. Kimseye sormaya çekinme ama önce buraya bir bak: çoğu sorunun cevabı burada.

## Bu kitap nasıl çalışır
- Herkes yazabilir. Eksik ya da eskimiş bir şey görürsen düzelt, kısa bir not bırak.
- Her değişiklik saklanır, istenirse eski hâline dönülür.
- **Okunması gerekli** sayfaların sonunda imzan istenir. Sayfa ciddi biçimde değişirse imza yenilenir.
- Son okumandan beri değişen paragraflar fosforlu kalemle işaretli görünür.

## İlk günün
1. Günce'ye giriş yap, profil fotoğrafını ve unvanını tamamla.
2. Ekibinle tanış: Ekip sayfasında herkesin ne yaptığı yazıyor.
3. "Yeni gelen rotası"ndaki sayfaları sırayla oku.

! Bir şeyi bilmiyor olmak sorun değil. Sormamak sorun.`,
  },
  {
    id: "ilk-haftan",
    sectionId: "hosgeldin",
    title: "İlk haftan",
    onboarding: 2,
    ownerId: "u-mgr",
    reviewedDaysAgo: 35,
    body: `İlk hafta öğrenme haftasıdır. Kimse senden mucize beklemiyor; ritmi yakalaman yeter.

## Hafta boyunca
- Her gün kısa bir rapor yaz: ne yaptın, nerede takıldın.
- Ekip liderinle hafta sonunda 20 dakikalık bir sohbet yapın.
- Görevler panosunda sana atanan küçük işlerle başla.

## Haftanın sonunda
- Çalışma saatlerini ve izin kurallarını biliyorsun.
- Hangi soruyu kime soracağını biliyorsun.
- Gerekli sayfaları okuyup imzaladın.`,
  },
  {
    id: "gunluk-rapor",
    sectionId: "nasil",
    title: "Günlük rapor",
    onboarding: 3,
    ownerId: "u-mgr",
    reviewedDaysAgo: 60,
    body: `Her iş gününün sonunda kısa bir rapor yazarız. Amaç denetim değil; kimin neye takıldığını erken görmek.

## İyi bir rapor
- **Ne yaptın:** bitirdiğin ya da ilerlettiğin işler.
- **Nerede takıldın:** yardım gereken yer, bekleyen onay.
- **Yarın:** sıradaki ilk iş.

Üç-beş satır yeter. Uzun yazmak zorunda değilsin.

## Ne zaman
Mesai bitmeden yaz. Unutursan Günce akşamüstü hatırlatır.`,
  },
  {
    id: "iletisim-kurallari",
    sectionId: "nasil",
    title: "İletişim kuralları",
    required: true,
    ownerId: "u-owner",
    reviewedDaysAgo: 45,
    body: `Kısa yaz, hızlı çöz. Herkesin odağı değerli.

## Sohbet
- İş konuşmaları Sohbet'te olur; kişisel telefon numarasına iş mesajı atılmaz.
- Bir konuya ait soruları ilgili proje konuşmasında sor, herkes görsün.
- Acil değilse mesai dışında yazdığın mesaj sabah iletilir. Acilse ⚡ ile işaretle.

## Toplantılar
- Gündemi olmayan toplantı yapılmaz.
- Toplantı 30 dakikayı geçecekse önceden haber verilir.
- Toplantıda alınan kararlar Sohbet'te mühürlenir.

! Müşteriye verilen her söz, yazılı olarak ilgili projeye not edilir.`,
  },
  {
    id: "kararlar",
    sectionId: "nasil",
    title: "Kararlar nasıl alınır",
    ownerId: "u-owner",
    reviewedDaysAgo: 90,
    body: `Bir konuda karar verildiğinde Sohbet'te ilgili mesaj mühürlenir. Kalıcı bir kural hâline gelen kararlar buraya da eklenir.

## Kararlardan gelen kurallar
§ Müşteriye söz verilen her teslim tarihi önce ekip liderine sorulur. (karar:dec-demo-tarih)
§ Yayına çıkan her sürüm için kısa bir sürüm notu yazılır. (karar:dec-demo-surum)`,
  },
  {
    id: "calisma-saatleri",
    sectionId: "mesai",
    title: "Çalışma saatleri",
    required: true,
    onboarding: 4,
    ownerId: "u-mgr",
    reviewedDaysAgo: 12,
    body: `## Mesai
Çalışma saatleri hafta içi 09.00–18.00. Öğle arası 12.30–13.30 arasında, bir saattir.

## Esnek başlangıç
- Gün içinde 10.00–16.00 arası herkes ulaşılabilir olmalı.
- Erken başlayan erken çıkabilir; ekip liderine haber vermek yeterli.

## Uzaktan çalışma
Haftada iki gün uzaktan çalışılabilir. Uzaktan çalışılan gün Çizelge'de işaretlenir.

! Uzaktan çalıştığın günlerde de mesai saatlerinde Sohbet'te çevrimiçi ol.`,
  },
  {
    id: "izin",
    sectionId: "mesai",
    title: "İzin nasıl alınır",
    required: true,
    ownerId: "u-mgr",
    reviewedDaysAgo: 150,
    body: `## Yıllık izin
1. İzin tarihlerini en az iki hafta önceden ekip liderine yaz.
2. Onaylanan izin Takvim'e işlenir.
3. İzne çıkmadan önce yarım kalan işlerini bir ekip arkadaşına devret.

## Hastalık
Sabah mesai başlamadan ekip liderine haber ver. Rapor varsa sonradan iletilir.

! Aynı ekipten iki kişi aynı hafta izne çıkacaksa önceden konuşulur.`,
  },
  {
    id: "masraflar",
    sectionId: "mesai",
    title: "Masraflar",
    ownerId: "u-owner",
    reviewedDaysAgo: 30,
    body: `İş için kendi cebinden harcama yaptıysan Harcamalar sayfasına fişiyle birlikte gir.

- Fiş fotoğrafı okunaklı olsun.
- Onaylanan masraflar ay sonunda ödenir.
- Şirket kartıyla yapılan her harcamanın fişi aynı gün yüklenir.`,
  },
  {
    id: "hesaplar",
    sectionId: "araclar",
    title: "Hesaplar ve şifreler",
    required: true,
    ownerId: "u-elif",
    reviewedDaysAgo: 250,
    body: `## Şifreler
- Şifreni kimseyle paylaşma; ekip arkadaşınla bile.
- Mümkün olan her hesapta iki adımlı doğrulamayı aç.
- Ortak hesapların şifreleri şifre yöneticisinde durur, mesajla gönderilmez.

## Cihazlar
Bilgisayarını başından kalkarken kilitle. Kaybolan cihazı hemen ekip liderine bildir.

! Şüpheli bir e-posta ya da bağlantı gelirse tıklama; ekran görüntüsünü Sohbet'te paylaş.`,
  },
  {
    id: "ekipman",
    sectionId: "araclar",
    title: "Ekipman",
    ownerId: "u-burak",
    reviewedDaysAgo: 200,
    body: `İşe başlarken sana bir bilgisayar ve gereken aksesuarlar verilir.

- Arızalanan ekipmanı Sohbet'te bildir, kendin tamir etmeye çalışma.
- İşten ayrılırken ekipman eksiksiz teslim edilir.`,
  },
  {
    id: "kime-ne-sorulur",
    sectionId: "kime",
    title: "Kime ne sorulur",
    onboarding: 5,
    ownerId: "u-owner",
    reviewedDaysAgo: 40,
    body: `Kimi arayacağını bilmediğinde buraya bak. Her sayfanın sahibine de sayfanın altındaki "Bunu kime sorarım?" ile ulaşabilirsin.

## Konuya göre
- **İzin, mesai, ekip işleri:** ekip liderin
- **Hesap, şifre, erişim:** sistemlerden sorumlu arkadaşın
- **Masraf ve ödeme:** şirket sahibi ya da muhasebe
- **Tasarım ve arayüz:** tasarım ekibi

! Aynı soruyu iki kişiye birden sorma; cevabı bekle ya da konuşmayı ilgili kişiye yönlendir.`,
  },
  {
    id: "sik-sorulanlar",
    sectionId: "sss",
    title: "Sık sorulanlar",
    ownerId: "u-zeynep",
    reviewedDaysAgo: 75,
    body: `## Raporumu yazmayı unuttum, ne olur?
Bir şey olmaz. Ertesi sabah önceki günün raporunu yazabilirsin.

## Bir sayfada hata gördüm.
Hemen düzelt! Bu kitabı herkes yazar. Sayfanın sağ üstündeki kalemle düzenleyebilirsin.

## Ekip arkadaşım izindeyken işini kim takip eder?
İzne çıkan kişi işlerini devrederken kime bıraktığını görevin üstüne yazar.`,
  },
];

export const SEED_REFS: Record<string, HbPage["refs"]> = {
  kararlar: {
    "dec-demo-tarih": { authorId: "u-owner", decidedAt: "" },
    "dec-demo-surum": { authorId: "u-mgr", decidedAt: "" },
  },
};

/** İskeleti verilen ana göre kurar (tarihler göreli) */
export function skeleton(now: Date, demo: boolean) {
  const iso = (daysAgo: number) => new Date(now.getTime() - daysAgo * 86_400_000).toISOString();
  const order = new Map<string, number>();
  const pages: HbPage[] = PAGES.map((p) => {
    const n = (order.get(p.sectionId) ?? 0) + 1;
    order.set(p.sectionId, n);
    const reviewed = iso(demo ? (p.reviewedDaysAgo ?? 30) : 0);
    const refs = Object.fromEntries(
      Object.entries(SEED_REFS[p.id] ?? {}).map(([k, v]) => [k, { ...v, decidedAt: iso(120) }]),
    );
    return {
      id: p.id,
      sectionId: p.sectionId,
      title: p.title,
      order: n,
      body: p.body,
      version: 1,
      ownerId: demo ? p.ownerId : undefined,
      required: !!p.required,
      signEpoch: 1,
      onboarding: !!p.onboarding,
      onboardingOrder: p.onboarding ?? 0,
      reviewedAt: reviewed,
      refs,
      createdAt: reviewed,
      createdById: demo ? (p.ownerId ?? "u-owner") : "sistem",
      updatedAt: reviewed,
      updatedById: demo ? (p.ownerId ?? "u-owner") : "sistem",
    };
  });
  const versions: HbVersion[] = pages.map((p) => ({
    id: `${p.id}-v1`,
    pageId: p.id,
    n: 1,
    title: p.title,
    body: p.body,
    kind: "create",
    authorId: p.createdById,
    createdAt: p.createdAt,
  }));
  const reads: HbRead[] = [];
  const signatures: HbSignature[] = [];

  if (demo) {
    // "Çalışma saatleri" geçen hafta değişti: Ahmet eski hâlini okumuştu (fosfor), Elif yenisini imzaladı
    const hours = pages.find((p) => p.id === "calisma-saatleri")!;
    const v1 = versions.find((v) => v.pageId === hours.id)!;
    v1.body = hours.body
      .replace("Haftada iki gün uzaktan çalışılabilir.", "Haftada bir gün uzaktan çalışılabilir.")
      .replace("\n- Erken başlayan erken çıkabilir; ekip liderine haber vermek yeterli.", "")
      .replace("\n\n! Uzaktan çalıştığın günlerde de mesai saatlerinde Sohbet'te çevrimiçi ol.", "");
    v1.createdAt = iso(40);
    hours.createdAt = iso(40);
    hours.version = 2;
    hours.updatedAt = iso(6);
    hours.updatedById = "u-mgr";
    versions.push({
      id: `${hours.id}-v2`,
      pageId: hours.id,
      n: 2,
      title: hours.title,
      body: hours.body,
      kind: "edit",
      note: "Uzaktan çalışma haftada iki güne çıktı",
      authorId: "u-mgr",
      createdAt: iso(6),
    });

    const read = (pageId: string, userId: string, version: number, daysAgo: number) =>
      reads.push({ pageId, userId, version, at: iso(daysAgo) });
    read("buraya-hos-geldin", "u-ahmet", 1, 9);
    read("ilk-haftan", "u-ahmet", 1, 9);
    read("calisma-saatleri", "u-ahmet", 1, 8);
    read("iletisim-kurallari", "u-ahmet", 1, 8);
    for (const u of ["u-elif", "u-burak", "u-zeynep", "u-can"]) {
      read("iletisim-kurallari", u, 1, 20);
      read("hesaplar", u, 1, 30);
    }
    read("calisma-saatleri", "u-elif", 2, 3);

    const sign = (pageId: string, userId: string, daysAgo: number) =>
      signatures.push({ pageId, userId, epoch: 1, at: iso(daysAgo) });
    for (const u of ["u-elif", "u-burak", "u-zeynep", "u-can", "u-mgr"]) sign("iletisim-kurallari", u, 20);
    sign("calisma-saatleri", "u-elif", 3);
    sign("calisma-saatleri", "u-mgr", 6);
    for (const u of ["u-elif", "u-zeynep"]) sign("hesaplar", u, 30);
  }

  return { sections: SKELETON_SECTIONS.map((s) => ({ ...s })), pages, versions, reads, signatures };
}
