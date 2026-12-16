/**
 * ⚠️ ÖRNEK VERİ — canlı durum, sohbet, çizelge, dosyalar ve mola odası.
 * Tamamen kurgusaldır; tarihler "şimdi"ye göre üretilir.
 */
import type {
  ActivityEvent,
  Attachment,
  ChatMessage,
  ChatThread,
  DailyReport,
  FileItem,
  GameScore,
  Presence,
  Project,
  ScheduleBlock,
  Task,
  User,
} from "../types";

const M = 60_000;
const H = 60 * M;

type Base = { users: User[]; projects: Project[]; tasks: Task[]; reports: DailyReport[] };

export function buildExtras(base: Base, t: number, sod: number) {
  const iso = (ms: number) => new Date(ms).toISOString();
  const team = base.users.filter((u) => u.branchId === "nev");

  // ─── Canlı durum ─────────────────────────────────────────
  const presence: Presence[] = [
    { userId: "u-owner", status: "ONLINE", screen: "canli", detail: "Ekibi izliyor", since: iso(t - 2 * M) },
    { userId: "u-mgr", status: "ONLINE", screen: "gorevler", detail: "Sprint panosunu düzenliyor", since: iso(t - 14 * M) },
    { userId: "u-ahmet", status: "ONLINE", screen: "projeler", detail: "Kasa Pro v3 detayında", since: iso(t - 6 * M) },
    { userId: "u-elif", status: "ONLINE", screen: "sohbet", detail: "Emre ile yazışıyor", since: iso(t - 3 * M) },
    { userId: "u-burak", status: "ONLINE", screen: "mola", detail: "Patpat oynuyor", since: iso(t - 4 * M) },
    { userId: "u-zeynep", status: "ONLINE", screen: "dosyalar", detail: "Tasarım klasörüne dosya yüklüyor", since: iso(t - 9 * M) },
    { userId: "u-can", status: "IDLE", screen: "akis", detail: "Raporları okuyor", since: iso(t - 22 * M) },
    { userId: "u-selin", status: "OFFLINE", screen: "panel", detail: "Son görülme", since: iso(t - 95 * M) },
  ];

  const activity: ActivityEvent[] = [
    { id: "e1", userId: "u-burak", screen: "mola", detail: "Mola odasına girdi", at: iso(t - 4 * M) },
    { id: "e2", userId: "u-elif", screen: "sohbet", detail: "Emre'ye mesaj gönderdi", at: iso(t - 3 * M) },
    { id: "e3", userId: "u-ahmet", screen: "projeler", detail: "Kasa Pro v3'ü açtı", at: iso(t - 6 * M) },
    { id: "e4", userId: "u-zeynep", screen: "dosyalar", detail: "odeme-akisi-v4.png yükledi", at: iso(t - 9 * M) },
    { id: "e5", userId: "u-mgr", screen: "gorevler", detail: "“Rol bazlı yetki testleri” incelemeye alındı", at: iso(t - 14 * M) },
    { id: "e6", userId: "u-can", screen: "akis", detail: "Akış sayfasına geçti", at: iso(t - 22 * M) },
    { id: "e7", userId: "u-burak", screen: "gorevler", detail: "“Garson çağırma” görevini güncelledi", at: iso(t - 31 * M) },
    { id: "e8", userId: "u-selin", screen: "panel", detail: "Çıkış yaptı", at: iso(t - 95 * M) },
  ];

  // ─── Sohbet ──────────────────────────────────────────────
  const threads: ChatThread[] = [
    { id: "g-nev", kind: "GROUP", name: "Nevşehir Ekibi", memberIds: base.users.map((u) => u.id), pinned: true },
    ...team.map((u) => ({ id: `dm-${u.id}`, kind: "DM" as const, memberIds: ["u-owner", u.id], pinned: u.role === "MANAGER" })),
  ];

  const msg = (threadId: string, authorId: string, body: string, minsAgo: number, read = true): ChatMessage => ({
    id: `${threadId}-${minsAgo}-${authorId}`,
    threadId,
    authorId,
    body,
    createdAt: iso(t - minsAgo * M),
    readBy: read ? threads.find((x) => x.id === threadId)!.memberIds : [authorId],
  });

  const messages: ChatMessage[] = [
    msg("g-nev", "u-mgr", "Günaydın ekip ☀️ Bugün 10:30'da kısa bir toplantı yapalım.", 300),
    msg("g-nev", "u-zeynep", "Tamamdır, ödeme akışı tasarımlarını da getiriyorum.", 296),
    msg("g-nev", "u-owner", "Kasa Pro yayın tarihini konuşalım, müşteri soruyor.", 280),
    msg("g-nev", "u-can", "Fiş yazıcı sürücüsü için test cihazı yarın geliyor 📦", 120),
    msg("g-nev", "u-burak", "Mola odasında XOX turnuvası var, katılan? 😄", 18, false),
    msg("g-nev", "u-elif", "Akşama doğru ben varım!", 12, false),

    msg("dm-u-mgr", "u-owner", "Emre, bu haftaki sprint nasıl gidiyor?", 190),
    msg("dm-u-mgr", "u-mgr", "İyi gidiyor. Ödeme ekranında bölünmüş ödeme kaldı, perşembe biter.", 186),
    msg("dm-u-mgr", "u-mgr", "Bayi Portalı müşteri toplantısı perşembeye alındı bu arada.", 95, false),

    msg("dm-u-ahmet", "u-ahmet", "Sepet bileşenini yeniden yazdım, ürün arama 3 kat hızlandı 🚀", 240),
    msg("dm-u-ahmet", "u-owner", "Harika! Ekran kaydını rapora ekler misin?", 236),
    msg("dm-u-ahmet", "u-ahmet", "Ekledim, akışta görebilirsiniz.", 230),

    msg("dm-u-elif", "u-owner", "Elif, Trendyol entegrasyonunda sorun var mı?", 400),
    msg("dm-u-elif", "u-elif", "Yok, hata yönetimini de ekledim. Hepsiburada'ya geçiyoruz.", 392),

    msg("dm-u-zeynep", "u-zeynep", "Ödeme akışı için 3 alternatif hazırladım, hangisini beğendiniz?", 150),
    msg("dm-u-zeynep", "u-owner", "2. alternatif daha sade olmuş, onunla devam edelim 👍", 140),
    msg("dm-u-zeynep", "u-zeynep", "Süper, revizyonları bugün bitiririm.", 138),

    msg("dm-u-can", "u-can", "Günce'nin panel ekranı hazır, bakmak ister misiniz?", 60, false),

    msg("dm-u-burak", "u-owner", "Burak, bugünkü raporunu girmeyi unutma.", 45),
    msg("dm-u-burak", "u-burak", "Tamam abi, akşama girerim 🙏", 40),

    msg("dm-u-selin", "u-selin", "1.4.2 cihaz testleri bitti, kritik hata yok.", 1300),
  ];

  // Sohbet ekleri: farklı ömür durumları görünsün (varsayılan ömür 30 gün)
  const D = 24 * 60;
  const withFile = (m: ChatMessage, a: Omit<Attachment, "id">): ChatMessage => ({ ...m, attachment: { id: `att-${m.id}`, ...a } });
  messages.push(
    // Süresiz: Dosyalar'a kaydedilmiş
    withFile(msg("g-nev", "u-owner", "Teklif şablonu bu, herkes bundan kullansın 🙏", 45 * D), {
      kind: "FILE", name: "teklif-sablonu.docx", size: 248_000, kept: true,
    }),
    // Süresi dolmuş: soluk iz
    withFile(msg("dm-u-mgr", "u-mgr", "Sprint 14 notları ekte.", 36 * D), {
      kind: "FILE", name: "sprint-14-notlari.pdf", size: 1_240_000,
    }),
    // Bitmek üzere: 2 gün kaldı
    withFile(msg("dm-u-zeynep", "u-zeynep", "Müşteri sunumunun son hali, bir göz atar mısınız?", 28 * D + 120), {
      kind: "FILE", name: "kasa-pro-sunum.pdf", size: 4_380_000,
    }),
    // Yeni
    withFile(msg("dm-u-zeynep", "u-zeynep", "Üçü yan yana 👇", 149), {
      kind: "IMAGE", name: "odeme-alternatifleri.png", size: 1_320_000, preview: "mobile",
    }),
    withFile(msg("dm-u-ahmet", "u-ahmet", "Ekran kaydı da burada 🎬", 233), {
      kind: "VIDEO", name: "sepet-demo.mp4", size: 18_600_000, preview: "dashboard",
    }),
    // "Bak şuna": 24 saniyelik ekran kaydı (örnekte gerçek video yok, temsili ekran çizilir)
    withFile(msg("dm-u-can", "u-can", "Abi şuna bir bakar mısın, Kaydet'e basınca dönüp duruyor 🙃", 58, false), {
      kind: "VIDEO", name: "Ekran kaydı · 0:24", size: 3_140_000, clip: 24,
    }),
    withFile(msg("g-nev", "u-can", "", 119), {
      kind: "FILE", name: "fis-yazici-surucu.zip", size: 8_450_000,
    }),
  );

  // ─── Çizelge (bugün 09:00–18:00) ─────────────────────────
  const at = (h: number, m = 0) => iso(sod + h * H + m * M);
  const schedule: ScheduleBlock[] = [];
  const B = (userId: string, kind: ScheduleBlock["kind"], title: string, s: [number, number], e: [number, number], projectId?: string) =>
    schedule.push({ id: `s-${userId}-${s[0]}${s[1]}`, userId, kind, title, start: at(...s), end: at(...e), projectId });

  for (const u of team) {
    B(u.id, "MEETING", "Günlük toplantı", [9, 30], [9, 50]);
    B(u.id, "BREAK", "Öğle arası", [12, 30], [13, 30]);
  }
  B("u-mgr", "REVIEW", "Kod incelemeleri", [10, 0], [11, 30], "kasa-pro");
  B("u-mgr", "MEETING", "Bayi Portalı müşteri görüşmesi", [14, 0], [15, 0], "bayi-portali");
  B("u-mgr", "FOCUS", "Sprint planlama", [15, 30], [17, 0]);
  B("u-ahmet", "FOCUS", "Bölünmüş ödeme", [10, 0], [12, 30], "kasa-pro");
  B("u-ahmet", "FOCUS", "Sipariş listesi düzeltmeleri", [13, 30], [16, 0], "bayi-portali");
  B("u-ahmet", "REVIEW", "PR inceleme", [16, 15], [17, 15]);
  // Müdür, Ahmet'in gününe bir inceleme bloğu bırakmış: çizelgede "Emre ekledi" diye görünür
  schedule[schedule.length - 1].addedBy = "u-mgr";
  B("u-elif", "FOCUS", "Cari ekstre PDF", [9, 0], [9, 30], "bayi-portali");
  B("u-elif", "FOCUS", "Cari ekstre PDF", [10, 0], [12, 30], "bayi-portali");
  B("u-elif", "SUPPORT", "Stok senkron destek", [13, 30], [14, 30], "stok-senkron");
  B("u-elif", "FOCUS", "Sorgu optimizasyonu", [14, 30], [17, 30]);
  B("u-burak", "FOCUS", "Garson çağırma", [10, 0], [12, 0], "mobil-siparis");
  B("u-burak", "BREAK", "Mola", [15, 0], [15, 30]);
  B("u-burak", "FOCUS", "Mağaza kontrol listesi", [13, 30], [15, 0], "mobil-siparis");
  B("u-zeynep", "FOCUS", "Ödeme akışı revizyonu", [10, 0], [12, 30], "kasa-pro");
  B("u-zeynep", "MEETING", "Tasarım sunumu", [14, 0], [14, 45], "kasa-pro");
  B("u-zeynep", "FOCUS", "Bayi paneli ana sayfa", [15, 0], [17, 30], "bayi-portali");
  B("u-can", "FOCUS", "Günce paneli", [10, 0], [12, 30], "gunce");
  B("u-can", "SUPPORT", "Sunucu bakımı", [13, 30], [14, 15]);
  B("u-can", "FOCUS", "Hepsiburada webhook", [14, 15], [17, 45], "stok-senkron");
  B("u-selin", "REVIEW", "Regresyon testleri", [10, 0], [12, 0], "kasa-pro");
  B("u-selin", "REVIEW", "Yetki testleri", [13, 30], [15, 30], "bayi-portali");

  // ─── Dosyalar ────────────────────────────────────────────
  const files: FileItem[] = [];
  for (const r of base.reports) {
    for (const a of r.attachments) files.push({ ...a, userId: r.userId, createdAt: r.createdAt, projectId: r.projectIds[0], reportId: r.id });
  }
  const DOCS: [string, number, string, string, number][] = [
    ["teklif-kasa-pro.pdf", 1_240_000, "kasa-pro", "u-mgr", 30],
    ["fis-yazici-protokol.pdf", 860_000, "kasa-pro", "u-can", 50],
    ["test-senaryolari.xlsx", 420_000, "kasa-pro", "u-selin", 70],
    ["odeme-akisi.fig.zip", 18_400_000, "kasa-pro", "u-zeynep", 26],
    ["fiyat-listesi.xlsx", 960_000, "bayi-portali", "u-elif", 40],
    ["bayi-sozlesmesi.docx", 310_000, "bayi-portali", "u-mgr", 90],
    ["api-semasi.json", 48_000, "bayi-portali", "u-elif", 20],
    ["magaza-metinleri.md", 12_000, "mobil-siparis", "u-burak", 34],
    ["tanitim-sunumu.pptx", 6_800_000, "mobil-siparis", "u-zeynep", 60],
    ["trendyol-kategoriler.csv", 2_100_000, "stok-senkron", "u-elif", 80],
    ["senkron-loglari.tar", 34_000_000, "stok-senkron", "u-can", 10],
    ["tasarim-tokenlari.css", 9_000, "gunce", "u-can", 15],
    ["roller.md", 7_000, "gunce", "u-mgr", 44],
    ["notlar.txt", 3_000, "gunce", "u-can", 5],
  ];
  DOCS.forEach(([name, size, projectId, userId, hoursAgo], i) =>
    files.push({ id: `f-${i}`, kind: "FILE", name, size, projectId, userId, createdAt: iso(t - hoursAgo * H) }),
  );
  files.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // ─── Mola odası skorları ─────────────────────────────────
  const scores: GameScore[] = [
    { userId: "u-burak", game: "balon", value: 412, at: iso(t - 4 * M) },
    { userId: "u-zeynep", game: "balon", value: 288, at: iso(t - 2 * H) },
    { userId: "u-can", game: "balon", value: 240, at: iso(t - 5 * H) },
    { userId: "u-elif", game: "balon", value: 196, at: iso(t - 26 * H) },
    { userId: "u-ahmet", game: "refleks", value: 214, at: iso(t - 3 * H) },
    { userId: "u-selin", game: "refleks", value: 231, at: iso(t - 25 * H) },
    { userId: "u-mgr", game: "refleks", value: 248, at: iso(t - 6 * H) },
    { userId: "u-burak", game: "refleks", value: 262, at: iso(t - 4 * H) },
    { userId: "u-elif", game: "xox", value: 9, at: iso(t - 1 * H) },
    { userId: "u-burak", game: "xox", value: 7, at: iso(t - 1 * H) },
    { userId: "u-can", game: "xox", value: 5, at: iso(t - 7 * H) },
    { userId: "u-zeynep", game: "xox", value: 4, at: iso(t - 27 * H) },
  ];

  return { presence, activity, threads, messages, schedule, files, scores };
}
