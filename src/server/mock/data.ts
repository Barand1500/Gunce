/**
 * ⚠️ ÖRNEK VERİ — veritabanı bağlanana kadar (Aşama 1) arayüzü beslemek için.
 * Kişiler ve projeler tamamen kurgusaldır. Tarihler "şimdi"ye göre üretilir,
 * böylece ekranlar her gün canlı görünür. Rastgelelik tohumludur: her istekte aynı sonuç.
 */
import { buildExtras } from "./extra";
import type { Branch, DailyReport, Notification, Project, Task, User } from "../types";
import type { Decision } from "@/features/decisions/types";
import type { WorkHours } from "@/features/quiet/hours";

function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const H = 3_600_000;
const D = 24 * H;

export const branches: Branch[] = [
  { id: "nev", name: "Nevşehir", city: "Nevşehir", isActive: true },
  { id: "ant", name: "Antalya", city: "Antalya", isActive: true },
];

export const users: User[] = [
  { id: "u-owner", name: "Murat Yılmaz", email: "murat@guzelteknoloji.com", role: "OWNER", title: "Genel Müdür", branchId: "ant", avatar: "kahve" },
  { id: "u-mgr", name: "Emre Koç", email: "emre@guzelteknoloji.com", role: "MANAGER", title: "Yazılım Ekip Lideri", branchId: "nev", avatar: "zeytin" },
  { id: "u-ahmet", name: "Ahmet Kaya", email: "ahmet@guzelteknoloji.com", role: "EMPLOYEE", title: "Frontend Geliştirici", branchId: "nev", avatar: "simit" },
  { id: "u-elif", name: "Elif Demir", email: "elif@guzelteknoloji.com", role: "EMPLOYEE", title: "Backend Geliştirici", branchId: "nev", avatar: "nar" },
  { id: "u-burak", name: "Burak Şahin", email: "burak@guzelteknoloji.com", role: "EMPLOYEE", title: "Mobil Geliştirici", branchId: "nev", avatar: "findik" },
  { id: "u-zeynep", name: "Zeynep Arslan", email: "zeynep@guzelteknoloji.com", role: "EMPLOYEE", title: "UI/UX Tasarımcı", branchId: "nev", avatar: "lokum" },
  { id: "u-can", name: "Can Öztürk", email: "can@guzelteknoloji.com", role: "EMPLOYEE", title: "Full-stack Geliştirici", branchId: "nev", avatar: "badem" },
  { id: "u-selin", name: "Selin Aydın", email: "selin@guzelteknoloji.com", role: "EMPLOYEE", title: "Test & Kalite", branchId: "nev", avatar: "pamuk" },
];

/**
 * Mesai saatleri (Sessiz saatler). Günler: 0 Pazar … 6 Cumartesi.
 * Elif'in mesaisi bilerek 09:00–10:00: örnekte mesaisi hemen her an bitmiş olsun, özellik görünsün.
 */
const WEEKDAYS = [1, 2, 3, 4, 5];
export const workHours: Record<string, WorkHours> = {
  "u-owner": { start: "09:00", end: "18:30", days: WEEKDAYS },
  "u-mgr": { start: "08:30", end: "18:00", days: WEEKDAYS },
  "u-ahmet": { start: "09:00", end: "18:00", days: WEEKDAYS },
  "u-elif": { start: "09:00", end: "10:00", days: WEEKDAYS },
  "u-burak": { start: "10:00", end: "19:00", days: WEEKDAYS },
  "u-zeynep": { start: "09:00", end: "17:30", days: WEEKDAYS },
  "u-can": { start: "09:00", end: "18:00", days: WEEKDAYS },
  "u-selin": { start: "08:30", end: "17:30", days: WEEKDAYS },
};

/**
 * Karar defteri örnekleri: sohbetten mühürlenmiş ve proje sayfasında doğrudan yazılmış birer karar.
 * messageId sohbet örnek verisindeki kimlik biçimindedir: `${threadId}-${dakikaÖnce}-${yazar}`.
 */
export function mockDecisions(now: Date): Decision[] {
  const t = now.getTime();
  const ago = (min: number) => new Date(t - min * 60_000).toISOString();
  return [
    {
      id: "dec-odeme-alt2",
      projectId: "kasa-pro",
      text: "Ödeme akışında 2. alternatifle (sade olan) devam ediyoruz.",
      threadId: "dm-u-zeynep",
      messageId: "dm-u-zeynep-140-u-owner",
      threadMemberIds: ["u-owner", "u-zeynep"],
      authorId: "u-owner",
      markedBy: "u-owner",
      decidedAt: ago(140),
      markedAt: ago(139),
    },
    {
      id: "dec-pilot",
      projectId: "kasa-pro",
      text: "Yayından önce iki hafta Antalya'daki 3 mağazada pilot kullanım yapılacak.",
      authorId: "u-owner",
      markedBy: "u-mgr",
      decidedAt: ago(3 * 24 * 60 + 200),
      markedAt: ago(3 * 24 * 60 + 190),
    },
  ];
}

/** Raporlama yapan ekip (Nevşehir) */
const team = users.filter((u) => u.branchId === "nev");

const REPORT_POOL: Record<string, string[]> = {
  "u-mgr": [
    "Sprint planlaması yapıldı, Kasa Pro v3 için öncelikler netleşti. Bayi Portalı müşteri toplantısı notları paylaşıldı.",
    "Kod incelemeleri tamamlandı (6 PR). Mobil Sipariş yayın takvimi müşteriyle teyit edildi.",
    "Ekip içi teknik toplantı: ödeme altyapısında kuyruk yapısına geçme kararı alındı.",
  ],
  "u-ahmet": [
    "Kasa Pro satış ekranında sepet bileşeni yeniden yazıldı; ürün arama artık 3 kat daha hızlı.",
    "Bayi Portalı sipariş listesine filtre ve toplu işlem eklendi. Responsive düzen düzeltmeleri yapıldı.",
    "Karanlık tema desteği eklendi, ikon setine geçildi. Lighthouse puanı 94'e çıktı.",
  ],
  "u-elif": [
    "Stok senkron servisi için Trendyol API entegrasyonu tamamlandı, hata yönetimi eklendi.",
    "Bayi Portalı yetkilendirme katmanı yazıldı; rol bazlı erişim testleri geçti.",
    "Veritabanı sorguları optimize edildi; rapor ekranı 4,2 sn'den 0,6 sn'ye indi.",
  ],
  "u-burak": [
    "Mobil Sipariş uygulamasında masa QR okutma akışı tamamlandı. iOS test sürümü hazırlandı.",
    "Push bildirimleri entegre edildi; sipariş durumu anlık güncelleniyor.",
    "Android'de ödeme ekranı çökme hatası giderildi, sürüm 1.4.2 mağazaya gönderildi.",
  ],
  "u-zeynep": [
    "Kasa Pro v3 ödeme akışı için yeni tasarımlar hazırlandı, 3 alternatif sunuldu.",
    "Bayi Portalı tasarım sistemi güncellendi: renkler, tipografi, bileşen kütüphanesi.",
    "Mobil Sipariş menü ekranı kullanılabilirlik testi yapıldı, 5 iyileştirme önerisi çıkarıldı.",
  ],
  "u-can": [
    "Günce projesine başlandı: giriş ekranı ve tasarım sistemi kuruldu.",
    "Stok senkron için Hepsiburada entegrasyonunun ilk sürümü hazır; test ortamında çalışıyor.",
    "Sunucu izleme kuruldu, hata bildirimleri e-postaya yönlendirildi.",
  ],
  "u-selin": [
    "Kasa Pro v3 regresyon testleri tamamlandı: 142 test, 3 hata kaydı açıldı.",
    "Mobil Sipariş 1.4.2 için cihaz testleri yapıldı (8 cihaz). Kritik hata yok.",
    "Bayi Portalı için otomatik uçtan uca testler yazıldı, CI'a eklendi.",
  ],
};

const COMMENTS = [
  { authorId: "u-owner", body: "Eline sağlık, çok iyi gidiyor 👏" },
  { authorId: "u-owner", body: "Müşteriye bu haftaya yetişir mi?" },
  { authorId: "u-mgr", body: "Ekran görüntüsünü de ekler misin?" },
  { authorId: "u-owner", body: "Ödeme ekranında 2. alternatif daha sade olmuş, onunla devam edelim." },
];

const PREVIEWS = ["dashboard", "mobile", "code", "chart"] as const;

/**
 * Ekibe katılış tarihleri (iş yıldönümü). User nesnesine KONMAZ: kişi yıldönümünü gizlediyse
 * tarih hiçbir ekrana sızmasın diye ayrı tutulur. Bugüne göre sabit: Emre'nin 3. yılı 2 gün sonra.
 * TODO(Aşama 1): User.joinedAt (boşsa createdAt).
 */
export function joinDates(now: Date): Record<string, string> {
  const at = (years: number, days: number) => {
    const d = new Date(now.getFullYear() - years, now.getMonth(), now.getDate() + days, 9);
    return d.toISOString();
  };
  return {
    "u-owner": at(9, 63),
    "u-mgr": at(3, 2),
    "u-ahmet": at(2, -118),
    "u-elif": at(4, 141),
    "u-burak": at(1, -57),
    "u-zeynep": at(2, 88),
    "u-can": at(5, -32),
    "u-selin": at(1, 170),
  };
}

export function buildMockData(now: Date) {
  const t = now.getTime();
  const rnd = seeded(20270101);
  const iso = (ms: number) => new Date(ms).toISOString();

  // Bugünün başlangıcı (yerel saat)
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const sod = startOfToday.getTime();
  const sinceMidnight = t - sod;

  // ─── Projeler ──────────────────────────────────────────────
  const projects: Project[] = [
    {
      id: "kasa-pro",
      name: "Kasa Pro v3",
      client: "GÜZEL Teknoloji",
      description: "Yeni nesil yazarkasa POS yazılımının üçüncü sürümü: hızlı satış, çoklu ödeme, bulut senkron.",
      color: 1,
      status: "ACTIVE",
      startDate: iso(t - 70 * D),
      dueDate: iso(t + 24 * D),
      memberIds: ["u-ahmet", "u-zeynep", "u-selin", "u-mgr"],
      milestones: [
        { id: "m1", title: "Tasarım", dueDate: iso(t - 40 * D) },
        { id: "m2", title: "Satış ekranı", dueDate: iso(t - 12 * D) },
        { id: "m3", title: "Ödeme akışı", dueDate: iso(t + 6 * D) },
        { id: "m4", title: "Yayın", dueDate: iso(t + 24 * D) },
      ],
      updatedAt: iso(t - 0.6 * H),
    },
    {
      id: "bayi-portali",
      name: "Bayi Portalı",
      client: "Bayi Ağı",
      description: "Bayilerin sipariş, fiyat listesi ve cari hesaplarını yönettiği B2B web paneli.",
      color: 3,
      status: "ACTIVE",
      startDate: iso(t - 35 * D),
      dueDate: iso(t + 45 * D),
      memberIds: ["u-elif", "u-ahmet", "u-zeynep"],
      milestones: [
        { id: "m1", title: "Analiz", dueDate: iso(t - 25 * D) },
        // Elle tamamlandı: yetki testi hâlâ incelemede (arayüzde "1 görev hâlâ açık" notu)
        { id: "m2", title: "Yetkilendirme", dueDate: iso(t - 2 * D), doneAt: iso(t - 1 * D) },
        { id: "m3", title: "Sipariş modülü", dueDate: iso(t + 18 * D) },
        { id: "m4", title: "Canlı", dueDate: iso(t + 45 * D) },
      ],
      updatedAt: iso(t - 2.5 * H),
    },
    {
      id: "mobil-siparis",
      name: "Mobil Sipariş",
      client: "Lezzet Durağı",
      description: "Restoranlar için QR menü ve masadan mobil sipariş uygulaması (iOS & Android).",
      color: 4,
      status: "ACTIVE",
      startDate: iso(t - 90 * D),
      dueDate: iso(t + 9 * D),
      memberIds: ["u-burak", "u-zeynep", "u-selin"],
      milestones: [
        { id: "m1", title: "MVP", dueDate: iso(t - 50 * D) },
        { id: "m2", title: "Ödeme", dueDate: iso(t - 15 * D) },
        { id: "m3", title: "Mağaza yayını", dueDate: iso(t + 9 * D) },
      ],
      updatedAt: iso(t - 1.2 * H),
    },
    {
      id: "stok-senkron",
      name: "Stok Senkron",
      client: "E-ticaret",
      description: "Trendyol, Hepsiburada ve N11 stoklarının tek merkezden otomatik eşitlenmesi.",
      color: 2,
      status: "ACTIVE",
      startDate: iso(t - 20 * D),
      dueDate: iso(t + 60 * D),
      memberIds: ["u-elif", "u-can"],
      milestones: [
        { id: "m1", title: "Trendyol", dueDate: iso(t - 3 * D) },
        { id: "m2", title: "Hepsiburada", dueDate: iso(t + 12 * D) },
        { id: "m3", title: "N11", dueDate: iso(t + 35 * D) },
      ],
      updatedAt: iso(t - 7 * D),
    },
    {
      id: "gunce",
      name: "Günce",
      client: "İç proje",
      description: "Ekip ile yönetimi buluşturan günlük raporlama ve iş takip uygulaması.",
      color: 5,
      status: "ACTIVE",
      startDate: iso(t - 3 * D),
      dueDate: iso(t + 18 * D),
      memberIds: ["u-can", "u-mgr"],
      milestones: [
        { id: "m1", title: "Tasarım sistemi", dueDate: iso(t - 1 * D) },
        { id: "m2", title: "Panel", dueDate: iso(t + 7 * D) },
        { id: "m3", title: "Canlı", dueDate: iso(t + 18 * D) },
      ],
      updatedAt: iso(t - 3 * H),
    },
    {
      id: "kurumsal-site",
      name: "Kurumsal Site",
      client: "GÜZEL Teknoloji",
      description: "Kurumsal web sitesi yenileme ve ürün kataloğu entegrasyonu.",
      color: 3,
      status: "DONE",
      startDate: iso(t - 120 * D),
      dueDate: iso(t - 30 * D),
      memberIds: ["u-ahmet", "u-zeynep"],
      milestones: [{ id: "m1", title: "Yayın", dueDate: iso(t - 30 * D), doneAt: iso(t - 31 * D) }],
      updatedAt: iso(t - 30 * D),
    },
  ];

  // Tüm örnek projeler yazılım ekibinin (Nevşehir) işleri
  projects.forEach((p) => (p.branchId ??= "nev"));

  // ─── Görevler ──────────────────────────────────────────────
  const T = (
    id: string,
    title: string,
    projectId: string,
    assigneeId: string,
    status: Task["status"],
    priority: Task["priority"],
    dueInDays?: number,
    tags: string[] = [],
  ): Task => ({
    id,
    title,
    projectId,
    assigneeId,
    status,
    priority,
    dueDate: dueInDays === undefined ? undefined : iso(sod + dueInDays * D + 18 * H),
    createdAt: iso(t - (3 + rnd() * 10) * D),
    doneAt: status === "DONE" ? iso(t - rnd() * 6 * D) : undefined,
    tags,
  });

  const tasks: Task[] = [
    T("t1", "Ödeme ekranı: bölünmüş ödeme", "kasa-pro", "u-ahmet", "IN_PROGRESS", "HIGH", 2, ["frontend"]),
    T("t2", "Fiş yazıcı sürücü entegrasyonu", "kasa-pro", "u-can", "TODO", "URGENT", 1, ["donanım"]),
    T("t3", "Ödeme akışı tasarım revizyonu", "kasa-pro", "u-zeynep", "REVIEW", "MEDIUM", 0, ["tasarım"]),
    T("t4", "v3 regresyon test planı", "kasa-pro", "u-selin", "DONE", "MEDIUM", -1, ["test"]),
    T("t5", "Çevrimdışı satış kuyruğu", "kasa-pro", "u-elif", "TODO", "HIGH", 6, ["backend"]),
    T("t6", "Ürün arama performansı", "kasa-pro", "u-ahmet", "DONE", "MEDIUM", -2, ["frontend"]),
    T("t7", "Sipariş listesi toplu işlem", "bayi-portali", "u-ahmet", "DONE", "MEDIUM", -1, ["frontend"]),
    T("t8", "Cari hesap ekstresi PDF", "bayi-portali", "u-elif", "IN_PROGRESS", "HIGH", 4, ["backend"]),
    T("t9", "Fiyat listesi içe aktarma (Excel)", "bayi-portali", "u-elif", "TODO", "MEDIUM", 9, ["backend"]),
    T("t10", "Bayi paneli ana sayfa tasarımı", "bayi-portali", "u-zeynep", "IN_PROGRESS", "MEDIUM", 3, ["tasarım"]),
    T("t11", "Rol bazlı yetki testleri", "bayi-portali", "u-selin", "REVIEW", "HIGH", 1, ["test"]),
    T("t12", "App Store ekran görüntüleri", "mobil-siparis", "u-zeynep", "TODO", "MEDIUM", 5, ["tasarım"]),
    T("t13", "Push bildirim izinleri (iOS)", "mobil-siparis", "u-burak", "DONE", "HIGH", -3, ["mobil"]),
    T("t14", "Garson çağırma özelliği", "mobil-siparis", "u-burak", "IN_PROGRESS", "MEDIUM", 4, ["mobil"]),
    T("t15", "1.4.2 cihaz testleri", "mobil-siparis", "u-selin", "DONE", "URGENT", -1, ["test"]),
    T("t16", "Mağaza yayın kontrol listesi", "mobil-siparis", "u-burak", "TODO", "HIGH", 7, ["mobil"]),
    T("t17", "Hepsiburada stok webhook", "stok-senkron", "u-can", "IN_PROGRESS", "HIGH", -1, ["entegrasyon"]),
    T("t18", "N11 API erişim başvurusu", "stok-senkron", "u-elif", "TODO", "LOW", 14, ["entegrasyon"]),
    T("t19", "Senkron hata raporu e-postası", "stok-senkron", "u-can", "TODO", "MEDIUM", 10, ["backend"]),
    T("t20", "Panel ve uygulama kabuğu", "gunce", "u-can", "IN_PROGRESS", "HIGH", 3, ["frontend"]),
    T("t21", "Rol ve yetki matrisi", "gunce", "u-mgr", "REVIEW", "MEDIUM", 2, ["analiz"]),
    T("t22", "Giriş ekranı animasyonları", "gunce", "u-can", "DONE", "MEDIUM", -1, ["tasarım"]),
    T("t23", "Sprint retrospektifi", "kasa-pro", "u-mgr", "DONE", "LOW", -2, []),
    T("t24", "Hata kayıtlarının önceliklendirilmesi", "kasa-pro", "u-selin", "IN_PROGRESS", "MEDIUM", 1, ["test"]),
  ];

  // Görev → aşama (her projenin m1, m2… kimlikleri kendi içinde)
  const MILESTONE: Record<string, string> = {
    t1: "m3", t2: "m3", t3: "m3", t4: "m4", t5: "m4", t6: "m2", t24: "m4",
    t7: "m3", t8: "m3", t9: "m3", t10: "m4", t11: "m2",
    t12: "m3", t13: "m2", t14: "m3", t15: "m3", t16: "m3",
    t17: "m2", t18: "m3",
    t20: "m2", t21: "m2", t22: "m1",
  };
  tasks.forEach((x) => (x.milestoneId = MILESTONE[x.id]));

  /** Bitmiş aşamaların geçmiş görevleri (rastgele sayı kullanmaz: diğer örnek veriler aynı kalsın) */
  const OLD = (
    id: string,
    title: string,
    projectId: string,
    milestoneId: string,
    assigneeId: string,
    doneDaysAgo: number,
    tags: string[] = [],
  ): Task => ({
    id,
    title,
    projectId,
    milestoneId,
    assigneeId,
    status: "DONE",
    priority: "MEDIUM",
    dueDate: iso(t - (doneDaysAgo - 1) * D),
    createdAt: iso(t - (doneDaysAgo + 9) * D),
    doneAt: iso(t - doneDaysAgo * D),
    tags,
  });
  tasks.push(
    OLD("h1", "Kasa ekranı tel çerçeveleri", "kasa-pro", "m1", "u-zeynep", 44, ["tasarım"]),
    OLD("h2", "Renk ve yazı seti", "kasa-pro", "m1", "u-zeynep", 42, ["tasarım"]),
    OLD("h3", "Hızlı ürün ızgarası", "kasa-pro", "m2", "u-ahmet", 14, ["frontend"]),
    OLD("h4", "Barkodla satış", "kasa-pro", "m2", "u-ahmet", 11, ["frontend"]),
    OLD("h5", "İndirim ve iade akışı", "kasa-pro", "m2", "u-elif", 10, ["backend"]),
    OLD("h6", "Bayi ihtiyaç görüşmeleri", "bayi-portali", "m1", "u-elif", 26, ["analiz"]),
    OLD("h7", "Giriş ve oturum yönetimi", "bayi-portali", "m2", "u-elif", 4, ["backend"]),
    OLD("h8", "QR menü okuma", "mobil-siparis", "m1", "u-burak", 54, ["mobil"]),
    OLD("h9", "Masadan sipariş sepeti", "mobil-siparis", "m1", "u-burak", 52, ["mobil"]),
    OLD("h10", "Kartla ödeme entegrasyonu", "mobil-siparis", "m2", "u-burak", 13, ["mobil"]),
    OLD("h11", "Trendyol stok eşitleme", "stok-senkron", "m1", "u-can", 4, ["entegrasyon"]),
    OLD("h12", "Renk ve yazı token'ları", "gunce", "m1", "u-can", 1, ["tasarım"]),
  );

  const DESC: Record<string, string> = {
    t1: "Nakit + kart, iki parçalı ödeme",
    t2: "ESC/POS komutları ve kâğıt sonu uyarısı",
    t3: "Müşteri geri bildirimleriyle 2. tur",
    t4: "142 senaryo, 3 hata kaydı",
    t5: "İnternet yokken satış, sonra eşitle",
    t6: "Arama 3 kat hızlandı",
    t7: "Çoklu seçim ve toplu onay",
    t8: "Aylık ekstre, imzalı PDF",
    t9: "Excel şablonu ve doğrulama",
    t10: "Özet kartlar ve son siparişler",
    t11: "Bayi, müdür, admin rolleri",
    t12: "6.7 ve 5.5 inç setleri",
    t13: "İzin akışı ve sessiz bildirim",
    t14: "Masadan tek dokunuşla çağrı",
    t15: "8 cihazda tam tur",
    t16: "Metinler, gizlilik, ekran görüntüleri",
    t17: "Stok değişince anlık bildirim",
    t18: "Satıcı paneli üzerinden başvuru",
    t19: "Günlük özet, hata listesi",
    t20: "Menü, üst bar, mobil gezinme",
    t21: "Patron, müdür, çalışan yetkileri",
    t22: "Açılış ve giriş geçişleri",
    t23: "Neler iyi gitti, neler gelişmeli",
    t24: "Kritik hatalar önce",
  };
  const PROGRESS: Record<Task["status"], number> = { TODO: 0, IN_PROGRESS: 40, REVIEW: 90, DONE: 100 };
  tasks.forEach((x, i) => {
    x.description = DESC[x.id];
    x.progress = x.status === "IN_PROGRESS" ? 20 + ((i * 17) % 60) : PROGRESS[x.status];
  });

  // ─── Günlük raporlar (son 7 gün) ──────────────────────────
  const reports: DailyReport[] = [];
  const skipToday = new Set(["u-burak", "u-selin"]); // asistan "rapor girmedi" uyarısı için
  for (let day = 0; day < 7; day++) {
    const dayStart = sod - day * D;
    const wd = new Date(dayStart).getDay();
    if (wd === 0) continue; // Pazar
    team.forEach((u, i) => {
      if (day === 0 && skipToday.has(u.id)) return;
      if (day > 0 && rnd() < 0.12) return;
      const pool = REPORT_POOL[u.id];
      const content = pool[(day + i) % pool.length];
      const createdAt =
        day === 0
          ? t - Math.min(sinceMidnight * 0.9, (i + 1) * 0.55 * H + rnd() * 0.4 * H)
          : dayStart + (16.5 + rnd() * 2) * H;
      const projectIds = projects
        .filter((p) => p.status !== "DONE" && p.memberIds.includes(u.id) && content.includes(p.name.split(" ")[0]))
        .map((p) => p.id);
      const withAttachment = rnd() < 0.55;
      const status: DailyReport["status"] =
        day === 0 ? (i === 1 ? "APPROVED" : "SUBMITTED") : rnd() < 0.85 ? "APPROVED" : "CHANGES_REQUESTED";
      // Ekin türü adıyla uyumlu: video .mp4, görsel .png (rastgele sayı sırası eskisiyle aynı kalsın)
      const video = withAttachment && rnd() < 0.25;
      reports.push({
        id: `r-${day}-${u.id}`,
        userId: u.id,
        createdAt: iso(createdAt),
        content,
        projectIds,
        status,
        attachments: withAttachment
          ? [
              {
                id: `a-${day}-${u.id}`,
                kind: video ? "VIDEO" : "IMAGE",
                name: video ? `ekran-kaydi-${day}${i}.mp4` : `ekran-${day}${i}.png`,
                size: Math.round(200_000 + rnd() * 2_400_000),
                preview: PREVIEWS[(day + i) % PREVIEWS.length],
              },
              ...(rnd() < 0.3
                ? [{ id: `b-${day}-${u.id}`, kind: "IMAGE" as const, name: "detay.png", size: 380_000, preview: PREVIEWS[(day + i + 1) % 4] }]
                : []),
            ]
          : [],
        comments:
          rnd() < 0.35
            ? [{ id: `c-${day}-${u.id}`, ...COMMENTS[(day + i) % COMMENTS.length], createdAt: iso(createdAt + 0.7 * H) }]
            : [],
        reactions: Math.floor(rnd() * 4),
      });
    });
  }
  reports.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // ─── Bildirimler (patron için) ─────────────────────────────
  const notifications: Notification[] = [
    { id: "n1", type: "TASK", title: "Görev incelemede", body: "Zeynep, “Ödeme akışı tasarım revizyonu” görevini incelemeye gönderdi.", href: "/gorevler", createdAt: iso(t - 0.4 * H), read: false },
    { id: "n2", type: "COMMENT", title: "Yeni yorum", body: "Emre: “Müşteri toplantısı perşembeye alındı.”", href: "/akis", createdAt: iso(t - 1.5 * H), read: false },
    { id: "n3", type: "REMINDER", title: "Rapor hatırlatması", body: "2 kişi bugünkü raporunu henüz girmedi.", href: "/panel", createdAt: iso(t - 2 * H), read: false },
    { id: "n4", type: "APPROVED", title: "Sürüm yayında", body: "Mobil Sipariş 1.4.2 mağazaya gönderildi.", href: "/projeler/mobil-siparis", createdAt: iso(t - 20 * H), read: true },
  ];

  const base = { now: iso(t), branches, users, projects, tasks, reports, notifications };
  return { ...base, ...buildExtras(base, t, sod), joined: joinDates(now) };
}

export type MockData = ReturnType<typeof buildMockData>;
