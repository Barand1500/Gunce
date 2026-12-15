import { formatPhone } from "./data";

export type CardInfo = { name: string; title: string; email: string; phone: string; city: string };

/** Rehbere eklenecek kartvizit dosyası (.vcf) indirir */
export function downloadVcard(card: CardInfo, company: string) {
  const [first, ...rest] = card.name.trim().split(" ");
  const esc = (s: string) => s.replace(/[,;\\]/g, (m) => `\\${m}`);
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${esc(rest.join(" "))};${esc(first ?? "")};;;`,
    `FN:${esc(card.name)}`,
    `ORG:${esc(company)}`,
    `TITLE:${esc(card.title)}`,
    `EMAIL;TYPE=WORK:${card.email}`,
    card.phone && `TEL;TYPE=CELL:${formatPhone(card.phone)}`,
    `ADR;TYPE=WORK:;;;${esc(card.city)};;;Türkiye`,
    "END:VCARD",
  ].filter(Boolean);
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/vcard;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${card.name.trim() || "kartvizit"}.vcf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
