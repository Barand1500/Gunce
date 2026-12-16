import "server-only";
import { deflateSync } from "node:zlib";

/*
 * Demo modu için örnek fiş görseli: kâğıt üstünde satır satır "yazı" bantları olan küçük bir PNG.
 * Dosya ya da harici kaynak gerekmez; her fişte satırlar biraz farklı (tohumdan üretilir).
 */

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

export function demoReceiptPng(seed: number, width = 300, height = 520): Buffer {
  let s = seed || 1;
  const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const px = Buffer.alloc(width * height * 3);
  const set = (x: number, y: number, r: number, g: number, b: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (y * width + x) * 3;
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = b;
  };
  const rect = (x: number, y: number, w: number, h: number, c: [number, number, number]) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, ...c);
  };
  // Hafif kirli beyaz kâğıt + çok hafif gren
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const n = Math.floor(rnd() * 6);
      set(x, y, 246 - n, 241 - n, 230 - n);
    }
  const ink: [number, number, number] = [70, 64, 60];
  const soft: [number, number, number] = [150, 142, 134];
  const m = 22;
  // Başlık
  rect(width / 2 - 60, 26, 120, 12, ink);
  rect(width / 2 - 44, 46, 88, 6, soft);
  rect(width / 2 - 52, 58, 104, 6, soft);
  // Kesik çizgi
  const dash = (y: number) => {
    for (let x = m; x < width - m; x += 8) rect(x, y, 4, 2, soft);
  };
  dash(80);
  let y = 96;
  const lines = 6 + Math.floor(rnd() * 5);
  for (let i = 0; i < lines; i++) {
    rect(m, y, 60 + Math.floor(rnd() * 110), 6, ink);
    const w = 30 + Math.floor(rnd() * 24);
    rect(width - m - w, y, w, 6, ink);
    y += 18;
  }
  dash(y + 4);
  y += 18;
  rect(m, y, 70, 10, ink);
  rect(width - m - 80, y, 80, 10, ink);
  y += 28;
  rect(m, y, 90, 5, soft);
  rect(m, y + 12, 120, 5, soft);
  // Barkod
  y = Math.max(y + 34, height - 90);
  for (let x = m + 20; x < width - m - 20;) {
    const w = 1 + Math.floor(rnd() * 3);
    if (rnd() > 0.35) rect(x, y, w, 46, ink);
    x += w + 1;
  }
  // Satırlar: her satır başında filtre baytı (0)
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let r = 0; r < height; r++) px.copy(raw, r * (width * 3 + 1) + 1, r * width * 3, (r + 1) * width * 3);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit derinliği
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
