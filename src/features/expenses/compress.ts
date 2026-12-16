"use client";

/**
 * Fiş fotoğrafını göndermeden önce küçültür: en uzun kenar 1600 px, JPEG. Telefonun 4–8 MB'lık fotoğrafı
 * ~200–500 KB'a iner, PDF'e de gömülebilir. EXIF (konum vb.) yeniden çizimde atılır.
 */
export async function compressReceipt(file: File, max = 1600): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Yalnızca fotoğraf");
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  const src: { w: number; h: number; draw: (c: CanvasRenderingContext2D, w: number, h: number) => void } = bmp
    ? { w: bmp.width, h: bmp.height, draw: (c, w, h) => c.drawImage(bmp, 0, 0, w, h) }
    : await new Promise((res, rej) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(url);
          res({ w: img.naturalWidth, h: img.naturalHeight, draw: (c, w, h) => c.drawImage(img, 0, 0, w, h) });
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          rej(new Error("Fotoğraf okunamadı"));
        };
        img.src = url;
      });
  const s = Math.min(1, max / Math.max(src.w, src.h));
  const w = Math.max(1, Math.round(src.w * s));
  const h = Math.max(1, Math.round(src.h * s));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, w, h);
  src.draw(c, w, h);
  bmp?.close();
  for (const q of [0.82, 0.7, 0.55]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && (blob.size < 1_500_000 || q === 0.55)) return blob;
  }
  throw new Error("Fotoğraf hazırlanamadı");
}

/** Yükler; fiş kimliğini döner */
export async function uploadReceipt(blob: Blob): Promise<string> {
  const form = new FormData();
  form.append("fis", blob, "fis.jpg");
  const res = await fetch("/api/harcamalar/fis", { method: "POST", body: form });
  const json = (await res.json().catch(() => null)) as { ok?: boolean; id?: string; error?: string } | null;
  if (!res.ok || !json?.ok || !json.id) throw new Error(json?.error ?? "Fiş yüklenemedi");
  return json.id;
}
