import type { Project, Task } from "@/server/types";

/**
 * Sürüm notları: biten görevlerden "Bu sürümde neler var" notu.
 * Müşteriye dili sade ve emojili; teknik dil görev numarası, etiket ve sorumluyla.
 */

export type ReleaseKind = "new" | "improve" | "fix";
export type ReleaseTone = "customer" | "tech";
export type Bump = "patch" | "minor" | "major";

export type ReleaseItem = {
  /** Kaynak görev (örnek notlarda ve elle yazılanlarda yok) */
  taskId?: string;
  /** Elle yazılan maddenin kimliği */
  id?: string;
  /** Görevden değil, elle yazıldı */
  custom?: boolean;
  title: string;
  /** Kısa açıklama (görevin açıklaması) */
  note?: string;
  kind: ReleaseKind;
  tags: string[];
  assigneeId?: string;
};

export type Release = {
  id: string;
  projectId: string;
  version: string;
  title?: string;
  /** Müşteriye kısa not — notun başında görünür */
  intro?: string;
  /** ISO */
  createdAt: string;
  authorId: string;
  tone: ReleaseTone;
  items: ReleaseItem[];
};

export const KINDS: Record<ReleaseKind, { label: string; customer: string; tech: string; emoji: string }> = {
  new: { label: "Yeni", customer: "Yeni neler var", tech: "Eklenenler", emoji: "✨" },
  improve: { label: "İyileştirme", customer: "Daha iyi çalışanlar", tech: "İyileştirmeler", emoji: "⚡" },
  fix: { label: "Düzeltme", customer: "Düzelttiklerimiz", tech: "Düzeltmeler", emoji: "🔧" },
};
export const KIND_ORDER: ReleaseKind[] = ["new", "improve", "fix"];

const lower = (s: string) => s.toLocaleLowerCase("tr");

/** Basit anahtar kelime sezgisi: hata → düzeltme, hız/revizyon → iyileştirme, gerisi yeni */
export function classify(t: Pick<Task, "title" | "description" | "tags">): ReleaseKind {
  // Düzeltme yalnızca başlık/etiketten anlaşılır ("3 hata kaydı" gibi açıklamalar yanıltmasın)
  const head = lower(`${t.title} ${t.tags.join(" ")}`);
  const text = lower(`${head} ${t.description ?? ""}`);
  if (/hata|düzelt|fix|bug|sorun|çök|onar|gideril/.test(head)) return "fix";
  if (/performans|hızlan|iyileş|revizyon|optimiz|güncelle|yenile|sadeleş|izin/.test(text)) return "improve";
  return "new";
}

/** Müşteriyi ilgilendirmeyen iç işler (test, analiz, toplantı) — varsayılan olarak seçilmez */
export function isInternal(t: Pick<Task, "title" | "tags">) {
  return (
    t.tags.some((g) => ["test", "analiz"].includes(lower(g))) ||
    /retrospektif|toplantı|önceliklendir|plan(ı|lama)/.test(lower(t.title))
  );
}

export function toItem(t: Task): ReleaseItem {
  return {
    taskId: t.id,
    title: t.title,
    note: t.description,
    kind: classify(t),
    tags: t.tags,
    assigneeId: t.assigneeId,
  };
}

export function bump(version: string | undefined, by: Bump) {
  if (!version) return by === "major" ? "1.0.0" : by === "minor" ? "0.1.0" : "0.0.1";
  const [a = 0, b = 0, c = 0] = version.split(".").map((n) => Number.parseInt(n, 10) || 0);
  if (by === "major") return `${a + 1}.0.0`;
  if (by === "minor") return `${a}.${b + 1}.0`;
  return `${a}.${b}.${c + 1}`;
}

/** Yeni özellik varsa ara sürüm, yoksa yama */
export const suggestBump = (items: ReleaseItem[]): Bump => (items.some((i) => i.kind === "new") ? "minor" : "patch");

export const compareVersion = (x: string, y: string) => {
  const a = x.split(".").map(Number);
  const b = y.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0);
  return 0;
};

export const grouped = (items: ReleaseItem[]) =>
  KIND_ORDER.map((k) => ({ kind: k, items: items.filter((i) => i.kind === k) })).filter((g) => g.items.length);

/** Kopyalanacak / sohbete gidecek düz metin */
export function renderText(
  r: Pick<Release, "version" | "title" | "intro" | "createdAt" | "items">,
  project: Pick<Project, "name">,
  tone: ReleaseTone,
  nameOf: (id: string) => string,
  /** Müşteri notunun imzası (Ayarlar › Şirket adı; boşsa imza satırı yok) */
  company = "",
) {
  const date = new Date(r.createdAt).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
  const lines: string[] = [];
  if (tone === "customer") {
    lines.push(`🚀 ${project.name} ${r.version} yayında!`);
    if (r.title) lines.push(r.title);
    if (r.intro) lines.push("", r.intro);
    lines.push("");
    for (const g of grouped(r.items)) {
      lines.push(`${KINDS[g.kind].emoji} ${KINDS[g.kind].customer}`);
      for (const i of g.items) lines.push(`• ${i.title}${i.note ? ` — ${i.note}` : ""}`);
      lines.push("");
    }
    lines.push("Görüşleriniz bizim için değerli. Teşekkürler! 💛");
    if (company) lines.push(company);
  } else {
    lines.push(`${project.name} v${r.version} · ${date}`);
    if (r.title) lines.push(r.title);
    if (r.intro) lines.push("", r.intro);
    lines.push("");
    for (const g of grouped(r.items)) {
      lines.push(`${KINDS[g.kind].tech}:`);
      for (const i of g.items) {
        const meta = [i.taskId && `#${i.taskId}`, i.custom && "elle", ...i.tags].filter(Boolean).join(", ");
        lines.push(`- ${i.title}${meta ? ` (${meta})` : ""}${i.assigneeId ? ` · ${nameOf(i.assigneeId)}` : ""}`);
      }
      lines.push("");
    }
  }
  return lines.join("\n").trim();
}

/** Örnek geçmiş sürümler — sunucu saatinden türetilir (hidrasyonla uyumlu) */
export function seedReleases(nowIso: string): Release[] {
  const t = Date.parse(nowIso);
  const D = 86_400_000;
  const at = (days: number) => new Date(t - days * D).toISOString();
  return [
    {
      id: "rel-seed-kasa-310",
      projectId: "kasa-pro",
      version: "3.1.0",
      title: "Daha hızlı kasa, daha az bekleme",
      intro: "Merhaba! Yoğun saatlerde kasada beklemeyi azaltmak için bu sürümde hıza odaklandık.",
      createdAt: at(24),
      authorId: "u-mgr",
      tone: "customer",
      items: [
        {
          title: "Hızlı satış ekranı",
          note: "Sık satılan ürünler tek dokunuşta",
          kind: "new",
          tags: ["frontend"],
          assigneeId: "u-ahmet",
        },
        {
          title: "Bulut yedekleme",
          note: "Satışlar her gece otomatik yedekleniyor",
          kind: "new",
          tags: ["backend"],
          assigneeId: "u-elif",
        },
        {
          title: "Ürün kartları yenilendi",
          note: "Fiyat ve stok bir bakışta",
          kind: "improve",
          tags: ["tasarım"],
          assigneeId: "u-zeynep",
        },
        { title: "Z raporunda kuruş yuvarlama hatası", kind: "fix", tags: ["backend"], assigneeId: "u-can" },
        {
          id: "seed-custom-1",
          custom: true,
          title: "Kasa eğitim videoları",
          note: "Yardım menüsünden 3 dakikalık kısa videolar",
          kind: "new",
          tags: [],
        },
      ],
    },
    {
      id: "rel-seed-kasa-311",
      projectId: "kasa-pro",
      version: "3.1.1",
      createdAt: at(9),
      authorId: "u-mgr",
      tone: "customer",
      items: [
        {
          title: "Fiş yazıcıda Türkçe karakter sorunu",
          note: "Ğ, ş ve İ harfleri artık doğru basılıyor",
          kind: "fix",
          tags: ["donanım"],
          assigneeId: "u-can",
        },
        {
          title: "Gün sonu raporu hızlandı",
          note: "Rapor 2 saniyede açılıyor",
          kind: "improve",
          tags: ["backend"],
          assigneeId: "u-elif",
        },
      ],
    },
    {
      id: "rel-seed-mobil-141",
      projectId: "mobil-siparis",
      version: "1.4.1",
      createdAt: at(16),
      authorId: "u-burak",
      tone: "customer",
      items: [
        { title: "Menü görselleri daha hızlı yükleniyor", kind: "improve", tags: ["mobil"], assigneeId: "u-burak" },
        {
          title: "Sepette adet değişince toplam güncellenmiyordu",
          kind: "fix",
          tags: ["mobil"],
          assigneeId: "u-burak",
        },
      ],
    },
    {
      id: "rel-seed-bayi-090",
      projectId: "bayi-portali",
      version: "0.9.0",
      title: "İlk deneme sürümü",
      createdAt: at(30),
      authorId: "u-mgr",
      tone: "tech",
      items: [
        { title: "Bayi girişi ve şifre sıfırlama", kind: "new", tags: ["backend"], assigneeId: "u-elif" },
        {
          title: "Sipariş geçmişi",
          note: "Son 12 ayın siparişleri",
          kind: "new",
          tags: ["frontend"],
          assigneeId: "u-ahmet",
        },
      ],
    },
  ];
}

/** Projenin en yüksek sürüm numaralı notu */
export const latestOf = (projectId: string, releases: Release[]) =>
  releases.filter((r) => r.projectId === projectId).sort((a, b) => compareVersion(b.version, a.version))[0];

/** Son sürümden beri biten ve henüz hiçbir nota girmemiş görevler */
export function pendingFor(projectId: string, tasks: Task[], releases: Release[]) {
  const used = new Set(releases.flatMap((r) => r.items.map((i) => i.taskId).filter(Boolean)));
  const last = releases
    .filter((r) => r.projectId === projectId)
    .reduce((m, r) => Math.max(m, Date.parse(r.createdAt)), 0);
  return tasks.filter(
    (t) =>
      t.projectId === projectId && t.status === "DONE" && !used.has(t.id) && (!t.doneAt || Date.parse(t.doneAt) > last),
  );
}

/** Maddenin listede kararlı anahtarı */
export const itemKey = (i: ReleaseItem, n: number) => i.taskId ?? i.id ?? `${i.kind}-${n}`;

/** Olay işleyicilerinde kullanılan kimlik ve zaman (çizim sırasında çağrılmaz) */
export const newId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
export const nowIso = () => new Date().toISOString();
