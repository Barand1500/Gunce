"use client";

import { useEffect, useRef, useState } from "react";
import type { ActivityEvent, Presence, ScreenKey } from "@/server/types";

/** Ekranlara göre örnek etkinlik açıklamaları */
export const DETAILS: Record<ScreenKey, string[]> = {
  panel: ["Genel bakışa göz atıyor", "Haftalık grafiği inceliyor"],
  akis: ["Raporları okuyor", "Bir rapora yorum yazıyor", "Bugünkü raporunu yazıyor"],
  gorevler: ["Görev panosunu düzenliyor", "Bir görevi tamamladı 🎉", "Yeni görev ekliyor"],
  projeler: ["Kasa Pro v3 detayında", "Bayi Portalı'nı inceliyor", "Mobil Sipariş aşamalarına bakıyor"],
  cizelge: ["Günün planına bakıyor", "Toplantı saatini kontrol ediyor"],
  sohbet: ["Ekip grubunda yazışıyor", "Emre ile yazışıyor", "Bir dosya paylaştı"],
  dosyalar: ["Dosya yüklüyor", "Tasarım klasörünü açtı", "Eski dosyaları temizliyor"],
  mola: ["Patpat oynuyor", "XOX oynuyor", "Refleks oyununda", "Yemek sıralaması yapıyor"],
  canli: ["Ekibi izliyor"],
  onay: ["Raporları onaylıyor"],
  ekip: ["Ekip profillerine bakıyor"],
  toplanti: ["Toplantıda", "Ekran paylaşıyor"],
  surumler: ["Sürüm notu hazırlıyor", "Sürüm notlarına bakıyor"],
  ayarlar: ["Profilini güncelliyor"],
  hesabim: ["Hesabına bakıyor"],
  // Masam özeldir: içeriği asla görünmez
  masam: ["Kendi masasında 🔒"],
  // Takvimin içeriği de görünmez (kişisel notlar özel)
  takvim: ["Takvime bakıyor"],
  harcamalar: ["Harcamalara bakıyor"],
  elkitabi: ["El kitabını okuyor", "El kitabına bir sayfa yazıyor"],
  // İzin türü ve tarihleri kişiye özel: yalnızca sayfada olduğu görünür
  izinler: ["İzinlere bakıyor"],
  hedefler: ["Hedeflere bakıyor", "Bir hedefin ilerlemesini güncelliyor"],
  // Yanıtlar isimsiz olabilir: yalnızca sayfada olduğu görünür
  anketler: ["Anketlere bakıyor", "Bir anket hazırlıyor"],
};

/** "… şu an Mola odasında" */
export const AT: Record<ScreenKey, string> = {
  panel: "Genel bakışta",
  akis: "Akışta",
  gorevler: "Görevlerde",
  projeler: "Projelerde",
  cizelge: "Çizelgede",
  sohbet: "Sohbette",
  dosyalar: "Dosyalarda",
  mola: "Mola odasında",
  canli: "Canlı takipte",
  onay: "Hızlı onayda",
  ekip: "Ekip sayfasında",
  toplanti: "Toplantıda",
  surumler: "Sürüm notlarında",
  ayarlar: "Ayarlarda",
  hesabim: "Hesabında",
  masam: "Kendi masasında",
  takvim: "Takvimde",
  harcamalar: "Harcamalarda",
  elkitabi: "El kitabında",
  izinler: "İzinlerde",
  hedefler: "Hedeflerde",
  anketler: "Anketlerde",
};

// Demo gezinmesi: kişiler bu sayfalar arasında dolaşır (yeni sayfaları da gezsinler)
const ROAM: ScreenKey[] = [
  "panel",
  "masam",
  "takvim",
  "akis",
  "gorevler",
  "projeler",
  "cizelge",
  "sohbet",
  "toplanti",
  "ekip",
  "mola",
  "dosyalar",
  "elkitabi",
  "harcamalar",
  "izinler",
  "hedefler",
  "anketler",
];
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/**
 * Canlı durum simülasyonu.
 * TODO(Aşama 8): gerçek veride her sayfa geçişi sunucuya bildirilecek (SSE / WebSocket),
 * bu kanca da o akışı dinleyecek. Arayüz aynı kalır.
 */
export function useLivePresence(initial: Presence[], initialEvents: ActivityEvent[], viewerId: string) {
  const [presence, setPresence] = useState(initial);
  const [events, setEvents] = useState(initialEvents);
  const [paused, setPaused] = useState(false);
  const ref = useRef(initial);

  useEffect(() => {
    if (paused) return;
    let timer: ReturnType<typeof setTimeout>;
    let n = 0;

    const step = () => {
      const prev = ref.current;
      const at = new Date().toISOString();
      const offline = prev.filter((p) => p.status === "OFFLINE");
      let next = prev;
      let ev: ActivityEvent | null = null;

      if (offline.length && Math.random() < 0.12) {
        // Biri giriş yapar
        const p = pick(offline);
        next = prev.map((x) =>
          x.userId === p.userId ? { ...x, status: "ONLINE", screen: "panel", detail: "Giriş yaptı", since: at } : x,
        );
        ev = { id: `live-${Date.now()}`, userId: p.userId, screen: "panel", detail: "Giriş yaptı 👋", at };
      } else {
        const movable = prev.filter((p) => p.userId !== viewerId && p.status !== "OFFLINE");
        if (!movable.length) {
          timer = setTimeout(step, 4000);
          return;
        }
        const p = pick(movable);
        if (Math.random() < 0.15) {
          // Boşta ↔ çevrimiçi
          const status = p.status === "IDLE" ? "ONLINE" : "IDLE";
          next = prev.map((x) =>
            x.userId === p.userId
              ? { ...x, status, since: at, detail: status === "IDLE" ? "Bir süredir hareketsiz" : x.detail }
              : x,
          );
          if (status === "ONLINE")
            ev = { id: `live-${Date.now()}`, userId: p.userId, screen: p.screen, detail: "Geri döndü", at };
        } else {
          const screen = pick(ROAM.filter((s) => s !== p.screen));
          const detail = pick(DETAILS[screen]);
          next = prev.map((x) => (x.userId === p.userId ? { ...x, status: "ONLINE", screen, detail, since: at } : x));
          ev = { id: `live-${Date.now()}`, userId: p.userId, screen, detail, at };
        }
      }
      ref.current = next;
      setPresence(next);
      if (ev) setEvents((e) => [ev!, ...e].slice(0, 40));
      n++;
      timer = setTimeout(step, n < 2 ? 2600 : 3200 + Math.random() * 3200);
    };

    timer = setTimeout(step, 1800);
    return () => clearTimeout(timer);
  }, [paused, viewerId]);

  return { presence, events, paused, setPaused };
}
