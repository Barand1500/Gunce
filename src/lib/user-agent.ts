/**
 * Tarayıcı kimliğinden (User-Agent) insan okunur cihaz adı: "Chrome · Windows".
 * Sunucuda (oturum listesi, yeni cihaz bildirimi) ve istemcide aynı sonucu verir.
 */

export type DeviceKind = "desktop" | "laptop" | "phone" | "tablet";
export type DeviceInfo = { browser: string; os: string; kind: DeviceKind; label: string };

export function parseUserAgent(ua: string | null | undefined): DeviceInfo {
  const s = ua ?? "";
  const browser = /Edg(e|A|iOS)?\//.test(s)
    ? "Edge"
    : /OPR\/|Opera/.test(s)
      ? "Opera"
      : /SamsungBrowser\//.test(s)
        ? "Samsung Internet"
        : /Firefox\/|FxiOS\//.test(s)
          ? "Firefox"
          : /Chrome\/|CriOS\//.test(s)
            ? "Chrome"
            : /Safari\//.test(s)
              ? "Safari"
              : "Tarayıcı";

  let os = "Bilinmeyen cihaz";
  let kind: DeviceKind = "desktop";
  if (/iPhone/.test(s)) [os, kind] = ["iPhone", "phone"];
  else if (/iPad/.test(s)) [os, kind] = ["iPad", "tablet"];
  else if (/Android/.test(s)) [os, kind] = /Mobile/.test(s) ? ["Android telefon", "phone"] : ["Android tablet", "tablet"];
  else if (/Mac OS X|Macintosh/.test(s)) [os, kind] = ["Mac", "laptop"];
  else if (/Windows/.test(s)) [os, kind] = ["Windows", "desktop"];
  else if (/CrOS/.test(s)) [os, kind] = ["Chromebook", "laptop"];
  else if (/Linux/.test(s)) [os, kind] = ["Linux", "desktop"];

  return { browser, os, kind, label: `${browser} · ${os}` };
}

/** IP'yi kişiye gösterilecek kısa biçime çevirir: yerel ağ adresleri "Yerel ağ" olur. */
export function describeIp(ip: string | null | undefined) {
  if (!ip) return "Konum bilinmiyor";
  const v = ip.replace(/^::ffff:/, "");
  if (v === "::1" || v === "127.0.0.1" || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(v)) return "Yerel ağ";
  return v;
}
