import { parseTodo } from "@/features/desk/parse";
import { useDesk } from "@/features/desk/store";
import type { Mood } from "@/features/tour/mascot";
import { type ModuleId, type ModuleState, pathOn } from "@/lib/modules";
import type { Notification, Presence, Role, ScheduleBlock, Task } from "@/server/types";

/**
 * Güni'nin "beyni".
 *
 * Şimdilik kural tabanlı: sorudaki anahtar kelimelere bakar, cevabı tarayıcıdaki
 * gerçek veriden (görevler, çizelge, rapor girmeyenler, bildirimler) üretir.
 *
 * TODO(Asistan): Gerçek yapay zekâ geldiğinde yalnızca `answer()` değişecek —
 * örn. `fetch("/api/guni", { method: "POST", body: JSON.stringify({ q, ctx }) })`.
 * İmza zaten asenkron; arayüz (panel, yazıyor göstergesi, eylem düğmeleri) aynı kalır.
 */

export type GuniAction =
  { label: string; href: string } | { label: string; run: "tour" | "focus" } | { label: string; ask: string };

export type GuniReply = { text: string; mood?: Mood; actions?: GuniAction[] };

export type GuniContext = {
  /** Tarayıcı saati (ms) */
  now: number;
  viewer: { id: string; name: string; role: Role };
  users: { id: string; name: string }[];
  tasks: Task[];
  schedule: ScheduleBlock[];
  missingToday: { id: string; name: string }[];
  notifications: Notification[];
  presence: Presence[];
  focusOthers: string[];
  /** Bakış modu: patron başkasının gözünden bakıyor; Masam'a yazılmaz */
  viewOnly?: boolean;
  /** Şirkette açık modüller: kapalı bir bölümü önermez, oraya götürmez */
  modules?: ModuleState;
};

/** Panelde hazır öneriler */
export const SUGGESTIONS = [
  "Bugün ne var?",
  "Geciken işler",
  "Kim rapor girmedi?",
  "Bu hafta nasıl gitti?",
  "Toplantım ne zaman?",
  "Bana bir espri yap",
];

const JOKES = [
  "— Abi bir bakar mısın, çalışmıyor.\n— Ne yaptın?\n— Hiçbir şey.\n— …\n— Bir de her şeyi güncelledim. 🙃",
  "Müşteri: “Ufak bir değişiklik olacak.”\nYazılımcı, üç haftalık planı sessizce çöpe atar. 🗑️",
  "— Benim bilgisayarımda çalışıyordu.\n— Tamam, müşteriye senin bilgisayarını kargolayalım o zaman. 📦",
  "Patron: “Bu iş ne kadar sürer?”\nYazılımcı: “İki gün.”\nTercümesi: iki hafta, bir gizemli hata, üç demlik çay. 🫖",
  "“Bunu kim yazdı ya?” diye sinirlendim, geçmişe baktım.\nBen yazmışım. Geçen salı. 🪞",
  "Kod yorumu: “Bunu sonra düzelteceğim.”\nTarih: 2019. 🕰️",
  "Cuma 17:55'te canlıya çıkmak cesaret değil, macera tutkusudur. 🎢",
  "Tasarımcı: “Bu buton biraz daha mutlu olabilir mi?”\nKöşeleri 2 piksel yuvarladık. Buton şu an çok mutlu. 😊",
  "Müşteri “logo biraz daha büyük olsun” dedi, büyüttük.\nŞimdi “biraz”ın kaç piksel olduğunu araştırıyoruz. 🔍",
  "Kapadokya'da balon turu: sabah 5'te kalkarsın, gökyüzünü izlersin.\nBizde canlıya çıkış: gece 2'de kalkarsın, logları izlersin. 🎈",
  "Antalya'da 30 derece, Nevşehir'de kar.\nOrtak noktaları: ikisinde de “bir dakika” 15 dakika sürüyor. ⏱️",
  "Sunucu: “Disk doldu.”\nEkip: “4 GB'lık son_son_FINAL_v3.mp4'ü kim yükledi?”\nHerkes aynı anda pencereden dışarı bakıyor. 🎬",
  "Toplantı bitti, kimse ne karar verildiğini hatırlamıyor.\nNeyse ki yarın bunu konuşmak için bir toplantı var. 📅",
  "İnternet kesilince ofis bir anda kütüphaneye döndü.\nİnsanlar birbiriyle konuşmaya başladı. Ürkütücüydü. 📶",
  "Hata mesajı: “Bilinmeyen bir hata oluştu.”\nTeşekkürler, çok aydınlatıcı oldu. 💡",
  "Hiç hatası olmayan yazılım da var tabii:\nhenüz yazılmamış olanı. ✍️",
  "Önce çalışsın, sonra güzel olsun, sonra hızlı olsun dedik.\nŞu an hâlâ “önce” kısmındayız. 🐢",
  "Mesai bitmeden 5 dakika önce bulunan hata,\nsabaha bırakılınca gece boyunca kendi kendine büyür. 🌱",
  "Şifre kuralları: en az 8 karakter, bir büyük harf, bir rakam, bir sembol\nve küçük bir kalp kırıklığı. 🔐",
  "Excel'den gelen müşteri listesi: 4.000 satır, 3 farklı tarih biçimi\nve bir hücrede sadece “bkz. yukarı”. 📊",
  "— Çay var mı?\n— Demleniyor.\n— Ne zaman hazır olur?\n— Yazılım tahminiyle mi, gerçek hayatla mı? 🍵",
  "Bir yazılımcının en büyük yalanı: “Bu son commit.”\nİkincisi: “Tamam, bu sefer gerçekten son.” 🫠",
  "Ben bir asistanım, yorulmam.\nAma sen yarım saattir aynı satıra bakıyorsan, mola odası seni çağırıyor. 🎮",
  "Çalışmayan kodu kimse görmeden düzelttim.\nKutlayamıyorum da, çünkü kimse bozulduğunu bilmiyordu. 🥲",
];

/** Aynı espri, hepsi bitmeden tekrar gelmesin. skip: o an uymayan espriler (ör. mola odası kapalıysa) */
let jokeBag: number[] = [];
function nextJoke(skip?: (joke: string) => boolean) {
  for (let tries = 0; tries <= JOKES.length; tries++) {
    if (!jokeBag.length) {
      jokeBag = JOKES.map((_, i) => i);
      for (let i = jokeBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [jokeBag[i], jokeBag[j]] = [jokeBag[j], jokeBag[i]];
      }
    }
    const joke = JOKES[jokeBag.pop()!];
    if (!skip?.(joke)) return joke;
  }
  return JOKES[0];
}

/** Modül kapalı mı (bağlamda modül bilgisi yoksa her şey açık sayılır) */
const off = (ctx: GuniContext, id: ModuleId) => !!ctx.modules && !ctx.modules[id];

/** Kapalı modülün yerine söylenecek kısa cümle; patrona açabileceği yeri gösterir */
function closed(ctx: GuniContext, what: string): GuniReply {
  const owner = ctx.viewer.role === "OWNER";
  return {
    mood: "think",
    text: `${what} bu şirkette kapalı.${owner ? " İstersen Ayarlar › Modüller'den açabilirsin." : " Açılmasını istersen patrona söyleyebilirsin."}`,
    actions: owner ? [{ label: "Modüllere git", href: "/ayarlar?sekme=moduller" }] : undefined,
  };
}

/**
 * Güni'nin cevabı. Kapalı modüllere giden düğmeler süzülür:
 * kapalı bir sayfaya götürmez, kapalı odak modunu başlatmaz.
 */
export async function answer(raw: string, ctx: GuniContext): Promise<GuniReply> {
  const r = await reply(raw, ctx);
  const m = ctx.modules;
  if (!m || !r.actions) return r;
  const actions = r.actions.filter(
    (a) => !(("href" in a && !pathOn(m, a.href)) || ("run" in a && a.run === "focus" && !m.odak)),
  );
  return { ...r, actions: actions.length ? actions : undefined };
}

const DAY = 86_400_000;
const first = (n: string) => n.split(" ")[0];
const norm = (s: string) =>
  s
    .toLocaleLowerCase("tr-TR")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));
const list = (names: string[]) =>
  names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} ve ${names[names.length - 1]}`;
const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
const inMin = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)} sa${m % 60 ? ` ${m % 60} dk` : ""}` : `${m} dk`;
};

export function greeting(ctx: GuniContext): GuniReply {
  const h = new Date(ctx.now).getHours();
  const hi = h < 6 ? "İyi geceler" : h < 12 ? "Günaydın" : h < 18 ? "İyi günler" : "İyi akşamlar";
  const icon = h < 6 ? "🌙" : h < 12 ? "☀️" : h < 18 ? "🌤️" : "🌆";
  return {
    mood: "wave",
    text: `${hi} ${first(ctx.viewer.name)}! ${icon} Ben Güni. Görevlere, çizelgeye ve ekibe göz kulak oluyorum. Ne merak ediyorsun?`,
  };
}

/** Kısa "söyleyecek bir şeyim var" ipucu: başlık düğmesindeki nokta için */
export function hasNews(ctx: GuniContext) {
  const sod = startOfDay(ctx.now);
  return (
    ctx.tasks.some((t) => t.status !== "DONE" && t.dueDate && Date.parse(t.dueDate) < sod) ||
    ctx.missingToday.length > 0
  );
}

function startOfDay(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const isMine = (t: Task, id: string) => (t.assigneeIds ?? [t.assigneeId]).includes(id);

async function reply(raw: string, ctx: GuniContext): Promise<GuniReply> {
  const q = norm(raw);
  const lead = ctx.viewer.role !== "EMPLOYEE";
  const name = (id: string) => first(ctx.users.find((u) => u.id === id)?.name ?? "Biri");
  const sod = startOfDay(ctx.now);
  const open = ctx.tasks.filter((t) => t.status !== "DONE");
  const scope = (ts: Task[]) => {
    const mine = ts.filter((t) => isMine(t, ctx.viewer.id));
    return lead && mine.length === 0 ? ts : mine;
  };
  const overdue = scope(open).filter((t) => t.dueDate && Date.parse(t.dueDate) < sod);
  const dueToday = scope(open).filter(
    (t) => t.dueDate && Date.parse(t.dueDate) >= sod && Date.parse(t.dueDate) < sod + DAY,
  );
  const unread = ctx.notifications.filter((n) => !n.read).length;

  // — Masam: "not al: …", "yapılacak: …", "hatırlat: …", "bana … hatırlat" —
  // Bakış modunda Masam kişiye özel: not/hatırlatma eklenmez
  const deskBlocked = ctx.viewOnly
    ? { mood: "think" as const, text: "Bakış modundasın: Masam kişiye özel, oraya bir şey bırakamam. 🔒" }
    : null;
  const noteM = /^\s*(?:bunu\s+)?(?:not\s+al|not\s+et|notla|not\s+düş)\s*[:,-]?\s*([\s\S]+)$/iu.exec(raw);
  if (noteM && noteM[1].trim()) {
    if (off(ctx, "masam")) return closed(ctx, "Masam");
    if (deskBlocked) return deskBlocked;
    useDesk.getState().addNote(noteM[1].trim());
    return {
      mood: "happy",
      text: "Not aldım, Masam'a bıraktım. 📝 Orayı yalnızca sen görürsün.",
      actions: [{ label: "Masama git", href: "/masam" }],
    };
  }
  const todoM =
    /^\s*(?:yapılacak|yapilacak|yapılacaklara\s+ekle|hatırlat|hatirlat|bana\s+hatırlat)\s*[:,-]?\s*([\s\S]+)$/iu.exec(raw) ??
    /^\s*bana\s+([\s\S]+?)\s+(?:diye\s+)?(?:hatırlat|hatirlat)\s*[.!]?\s*$/iu.exec(raw);
  if (todoM && todoM[1].trim()) {
    if (off(ctx, "masam")) return closed(ctx, "Masam");
    if (deskBlocked) return deskBlocked;
    const p = parseTodo(todoM[1].trim(), ctx.now);
    useDesk.getState().addTodo({ title: p.title, due: p.due, time: p.time });
    const when = p.chips.map((c) => c.label).join(" · ");
    return {
      mood: "happy",
      text: `Masana ekledim: “${p.title}”${when ? ` — ${when}` : ""}.${p.time ? " Saati gelince hatırlatırım. ⏰" : ""}`,
      actions: [{ label: "Masama git", href: "/masam" }],
    };
  }
  if (has(q, "masam", "notlarım", "notlarim", "yapılacaklarım", "yapilacaklarim", "not al", "hızlı not")) {
    if (off(ctx, "masam")) return closed(ctx, "Masam");
    return {
      mood: "point",
      text: "Masam senin köşen: yapılacakların ve notların, yalnızca sen görürsün. Her yerden Alt+N ile hızlı not alabilirsin. Bana da “not al: …” ya da “hatırlat: yarın 10:00 faturayı kes” yazabilirsin. 🗒️",
      actions: [{ label: "Masama git", href: "/masam" }],
    };
  }

  // — Selam / teşekkür —
  if (has(q, "teşekkür", "sağ ol", "sagol", "eyvallah", "tşk")) {
    return { mood: "wink", text: "Rica ederim! Ne zaman istersen buradayım. 🧡" };
  }
  if (/^(merhaba|selam|naber|nasılsın|hey|sa|slm)\b/.test(q)) {
    return {
      mood: "wave",
      text: "Selam! 👋 Bugün harika gidiyorum, seni gördüm daha da iyi oldum. Ne bakalım?",
      actions: [{ label: "Bugün ne var?", ask: "Bugün ne var?" }],
    };
  }

  // — Espri —
  if (has(q, "espri", "şaka", "fıkra", "güldür", "komik")) {
    return { mood: "wink", text: nextJoke((j) => off(ctx, "mola") && j.includes("mola odası")), actions: [{ label: "Bir tane daha 😄", ask: "Bir espri daha yap" }] };
  }

  // — Bak şuna: ekran kaydı —
  if (has(q, "bak şuna", "ekran kayd", "ekranımı", "ekranimi", "ekranı göster", "anydesk", "kayıt al")) {
    return {
      mood: "point",
      text: "Sohbette yazma alanının yanındaki 🎬 Bak şuna düğmesine bas: ekranını seç, 3-2-1, 30 saniyeye kadar konuşarak göster. Kayıt mesaj olarak gider, AnyDesk açmaya gerek kalmaz. 👀",
      actions: [{ label: "Sohbete git", href: "/sohbet" }],
    };
  }

  // — Hesabım: şifre, oturumlar, telefon —
  if (has(q, "şifre", "sifre", "parola", "hesabım", "hesabim", "oturum", "cihaz", "telefon numara", "kartvizit")) {
    return {
      mood: "point",
      text: "Şifreni, açık oturumlarını ve kartvizitini Hesabım sayfasında bulursun. Tanımadığın bir cihaz görürsen oradan tek dokunuşla kapatabilirsin. 🔐",
      actions: [{ label: "Hesabıma git", href: "/hesabim" }],
    };
  }

  // — Tur / yardım —
  if (has(q, "tur", "rehber", "gezdir", "nasıl kullan", "yardım")) {
    return {
      mood: "point",
      text: "Seni Günce'de kısa bir tura çıkarabilirim. Her şeyi tek tek gösteririm, bir dakikanı bile almaz.",
      actions: [{ label: "Turu başlat 🧭", run: "tour" }],
    };
  }

  // — Odak —
  if (has(q, "odak", "konsantre", "rahatsız etme")) {
    if (off(ctx, "odak")) return closed(ctx, "Odak modu");
    const others = ctx.focusOthers.map(name);
    return {
      mood: "think",
      text:
        "Odak modunda bildirimler susar, ekip seni 🎧 ile görür." +
        (others.length ? ` Şu an ${list(others)} odakta, rahatsız etmeyelim.` : ""),
      actions: [{ label: "25 dk odaklan", run: "focus" }],
    };
  }

  // — Geciken işler —
  if (has(q, "gecik", "geç kal", "gecikmiş", "geride", "yetiş")) {
    if (overdue.length === 0) return { mood: "cheer", text: "Geciken iş yok! 🎉 Herkes yetişmiş görünüyor." };
    const lines = overdue
      .slice(0, 4)
      .map((t) => `• ${t.title}${lead ? ` — ${name(t.assigneeId)}` : ""}`)
      .join("\n");
    return {
      mood: "think",
      text: `${overdue.length} iş gecikmiş:\n${lines}${overdue.length > 4 ? `\n…ve ${overdue.length - 4} tane daha.` : ""}`,
      actions: [{ label: "Görevlere git", href: "/gorevler" }],
    };
  }

  // — Rapor girmeyenler —
  if (has(q, "rapor", "girmedi", "yazmadı")) {
    // Kimin rapor girmediği yalnızca patron/müdürün bilgisidir; çalışana kendi durumu söylenir
    if (!lead)
      return {
        mood: "wink",
        text: "Ekibin raporlarını patronla müdür takip ediyor. Ben senin raporuna bakarım: bugünkünü yazdıysan harika, yazmadıysan iki dakikanı alır. ✍️",
        actions: [{ label: "Raporumu yaz", href: "/akis" }],
      };
    if (ctx.missingToday.length === 0) return { mood: "cheer", text: "Bugün herkes raporunu girmiş. Ekip harika! 🙌" };
    const names = ctx.missingToday.map((u) => first(u.name));
    return {
      mood: "search",
      text: `Bugün ${list(names)} henüz rapor girmedi. ${lead ? "Bir hatırlatma iyi gelebilir." : "Sen girdin mi? 😉"}`,
      actions: lead ? [{ label: "Akışa bak", href: "/akis" }] : [{ label: "Raporumu yaz", href: "/akis" }],
    };
  }

  // — Toplantı / çizelge —
  if (has(q, "toplantı", "toplanti", "çizelge", "takvim", "ne zaman", "sıradaki", "plan")) {
    const mine = ctx.schedule.filter((b) => b.userId === ctx.viewer.id);
    const pool = lead && mine.length === 0 ? ctx.schedule.filter((b) => b.kind === "MEETING") : mine;
    const upcoming = pool
      .filter((b) => Date.parse(b.end) > ctx.now)
      .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    const now = upcoming.find((b) => Date.parse(b.start) <= ctx.now);
    const next = upcoming.find((b) => Date.parse(b.start) > ctx.now);
    if (!now && !next) {
      return {
        mood: "relax",
        text: "Bugün için başka plan görünmüyor. Kafa rahat! ☕",
        actions: [{ label: "Çizelgeye git", href: "/cizelge" }],
      };
    }
    const parts: string[] = [];
    if (now) parts.push(`Şu an “${now.title}” sürüyor, ${inMin(Date.parse(now.end) - ctx.now)} kaldı.`);
    if (next)
      parts.push(
        `Sıradaki: “${next.title}” saat ${hhmm(next.start)}'de (${inMin(Date.parse(next.start) - ctx.now)} sonra)${lead && mine.length === 0 ? ` · ${name(next.userId)}` : ""}.`,
      );
    return { mood: "point", text: parts.join(" "), actions: [{ label: "Çizelgeye git", href: "/cizelge" }] };
  }

  // — Hafta özeti —
  if (has(q, "hafta", "nasıl gitti", "performans", "verim")) {
    const done = ctx.tasks.filter((t) => t.status === "DONE" && t.doneAt && Date.parse(t.doneAt) >= ctx.now - 7 * DAY);
    const by = new Map<string, number>();
    for (const t of done) by.set(t.assigneeId, (by.get(t.assigneeId) ?? 0) + 1);
    const top = [...by.entries()].sort((a, b) => b[1] - a[1])[0];
    if (done.length === 0)
      return { mood: "think", text: "Son 7 günde kapanan iş görünmüyor. Belki büyük bir şey pişiyordur? 🍳" };
    return {
      mood: "cheer",
      text: `Son 7 günde ${done.length} iş ${lead ? "kapandı" : "kapattın"}. ${lead && top ? `En çok kapatan ${name(top[0])} (${top[1]}). 🏆 ` : ""}Açıkta ${open.length} iş var.`,
      actions:
        lead && !off(ctx, "ozet") ? [{ label: "Özeti izle ✨", href: "/panel" }] : [{ label: "Görevlerim", href: "/gorevler" }],
    };
  }

  // — Kim çevrimiçi —
  if (has(q, "çevrimiçi", "kim var", "kimler", "online", "ofiste")) {
    const on = ctx.presence
      .filter((p) => p.status !== "OFFLINE" && p.userId !== ctx.viewer.id)
      .map((p) => name(p.userId));
    return {
      mood: "happy",
      text: on.length
        ? `Şu an ${on.length} kişi çevrimiçi: ${list(on)}.`
        : "Şu an kimse çevrimiçi değil. Sessiz bir an. 🌙",
      actions:
        lead && !off(ctx, "canli") ? [{ label: "Canlı takip", href: "/canli" }] : [{ label: "Sohbete git", href: "/sohbet" }],
    };
  }

  // — Bildirimler —
  if (has(q, "bildirim", "yeni ne", "haber")) {
    return {
      mood: unread ? "point" : "sleep",
      text: unread
        ? `${unread} okunmamış bildirimin var. Zil simgesinde seni bekliyorlar. 🔔`
        : "Okunmamış bildirim yok. Her şey sakin. 😴",
    };
  }

  // — Bugün —
  if (has(q, "bugün", "bugun", "ne var", "özet", "durum", "gündem")) {
    const meetings = (
      lead ? ctx.schedule.filter((b) => b.kind === "MEETING") : ctx.schedule.filter((b) => b.userId === ctx.viewer.id)
    ).filter((b) => Date.parse(b.start) > ctx.now).length;
    const bits = [
      dueToday.length ? `${dueToday.length} iş bugün teslim` : null,
      overdue.length ? `${overdue.length} iş gecikmiş` : null,
      meetings ? `${meetings} ${lead ? "toplantı" : "plan"} daha var` : null,
      lead && ctx.missingToday.length ? `${ctx.missingToday.length} kişi rapor girmedi` : null,
      unread ? `${unread} okunmamış bildirim` : null,
    ].filter(Boolean) as string[];
    if (bits.length === 0) return { mood: "relax", text: "Bugün sakin görünüyor. Bir çay koy, keyfini çıkar. 🍵" };
    return {
      mood: "happy",
      text: `Bugün özetle: ${bits.join(", ")}.`,
      actions: [
        overdue.length ? { label: "Geciken işler", ask: "Geciken işler" } : null,
        meetings ? { label: "Toplantım ne zaman?", ask: "Toplantım ne zaman?" } : null,
      ].filter(Boolean) as GuniAction[],
    };
  }

  return {
    mood: "think",
    text: "Bunu henüz bilmiyorum ama yakında öğreneceğim 🧠 Şimdilik şunları sorabilirsin:",
    actions: SUGGESTIONS.slice(0, 3).map((s) => ({ label: s, ask: s })),
  };
}
