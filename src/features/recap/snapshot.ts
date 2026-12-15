"use client";

import { toBlob } from "html-to-image";
import { useChat } from "@/features/chat/store";
import type { Role } from "@/server/types";

/**
 * Özet sayfasının fotoğrafı: sayfa + üstündeki kalem notları tek PNG olur.
 * İndirilir ya da sohbette birine resim eki olarak gönderilir.
 */

/** Sayfanın ön yüzünü (kâğıt + notlar) PNG'ye çevirir */
export async function capturePage(el: HTMLElement): Promise<Blob> {
  const bg = getComputedStyle(el).backgroundColor;
  const blob = await toBlob(el, {
    pixelRatio: Math.min(3, Math.max(2, window.devicePixelRatio || 1)),
    backgroundColor: bg,
    cacheBust: true,
    // Fotoğrafta düğmeler ve imleç ipuçları görünmesin
    filter: (n) => !(n instanceof HTMLElement && n.dataset.noSnap === "true"),
  });
  if (!blob) throw new Error("Görüntü alınamadı");
  return blob;
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Dosya adı: ozet-bu-hafta-s3.png */
export function snapshotName(periodLabel: string, page: number) {
  const slug = periodLabel
    .toLocaleLowerCase("tr")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `ozet-${slug}-s${page}.png`;
}

/**
 * Bakan kişinin kime doğrudan yazabildiği: patron herkesle birebir konuşur (dm-<kişi>);
 * müdür yalnızca patronla (kendi dm-<kendisi> konuşması).
 * TODO(Aşama 3): sunucudaki konuşma listesinden okunacak.
 */
export function dmThreadFor(viewer: { id: string; role: Role }, toUserId: string) {
  if (viewer.role === "OWNER") return `dm-${toUserId}`;
  return `dm-${viewer.id}`;
}

/**
 * Fotoğrafı sohbete resim eki olarak bırakır. Konuşma kimliğini döndürür.
 * Ek bu oturumda görünür (blob adresi); yükleme sunucuya geçince kalıcı olacak (Aşama 3).
 */
export async function sendSnapshotToChat({
  blob,
  threadId,
  viewerId,
  name,
  caption,
}: {
  blob: Blob;
  threadId: string;
  viewerId: string;
  name: string;
  caption: string;
}) {
  // Sohbet deposu tarayıcıdan okunmadan yazılırsa eski mesajların üstüne yazar
  await useChat.persist.rehydrate();
  const at = new Date().toISOString();
  const id = `recap-${Date.now().toString(36)}`;
  useChat.getState().send({
    id,
    threadId,
    authorId: viewerId,
    body: caption,
    createdAt: at,
    readBy: [viewerId],
    attachment: { id: `${id}-img`, kind: "IMAGE", name, size: blob.size, url: URL.createObjectURL(blob) },
  });
  return threadId;
}
