/**
 * Teşekkür notları — "Eline sağlık" dokunuşu.
 * TODO(Aşama 1): `Thanks` tablosuna yazılacak; alıcıya bildirim sunucudan gidecek.
 */

export type Thanks = {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  createdAt: string;
  /** Bir görev üzerinden gönderildiyse */
  taskId?: string;
  taskTitle?: string;
};

/** Tek dokunuşla gönderilen hazır notlar */
export const SUGGESTIONS = ["Eline sağlık 👏", "Hayat kurtardın 🙏", "Süpersin ✨", "Harika iş çıkardın 🌟"];

export const DEFAULT_NOTE = SUGGESTIONS[0];

const H = 3_600_000;

/** Örnek teşekkürler — tarihler ekranın "şimdi"sine göre (sunucu ve istemcide aynı) */
export function mockThanks(now: string): Thanks[] {
  const at = (hours: number) => new Date(Date.parse(now) - hours * H).toISOString();
  return [
    { id: "th-1", fromId: "u-ahmet", toId: "u-owner", text: "Bayram izni için çok sağ ol 🙏", createdAt: at(3) },
    { id: "th-2", fromId: "u-elif", toId: "u-ahmet", text: "Hayat kurtardın 🙏 O hatayı sen buldun.", createdAt: at(20) },
    { id: "th-3", fromId: "u-mgr", toId: "u-owner", text: "Sunucu ödemesini hemen onayladığın için teşekkürler.", createdAt: at(27) },
    { id: "th-4", fromId: "u-mgr", toId: "u-zeynep", text: "Ödeme ekranı tasarımı harika olmuş ✨", createdAt: at(50), taskTitle: "Ödeme akışı tasarımı" },
    { id: "th-5", fromId: "u-owner", toId: "u-can", text: "Eline sağlık 👏", createdAt: at(74), taskTitle: "Panel ekranı" },
    { id: "th-6", fromId: "u-selin", toId: "u-burak", text: "Testlerin hepsi geçti, süpersin ✨", createdAt: at(118) },
    { id: "th-7", fromId: "u-zeynep", toId: "u-ahmet", text: "Eline sağlık 👏", createdAt: at(142) },
    { id: "th-8", fromId: "u-burak", toId: "u-elif", text: "API dokümanı çok net olmuş, sağ ol.", createdAt: at(214) },
    { id: "th-9", fromId: "u-owner", toId: "u-ahmet", text: "Harika iş çıkardın 🌟", createdAt: at(290), taskTitle: "Bayi portalı giriş ekranı" },
    { id: "th-10", fromId: "u-can", toId: "u-selin", text: "Gece yarısı test için kaldığın için teşekkürler 🌙", createdAt: at(400) },
  ];
}

/** Türkçe yönelme eki: Ahmet'e, Can'a, Emre'ye */
export function toName(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? name;
  const lower = first.toLocaleLowerCase("tr");
  const vowels = lower.match(/[aeıioöuü]/g);
  const last = vowels?.[vowels.length - 1] ?? "e";
  const back = "aıou".includes(last);
  const endsVowel = /[aeıioöuü]$/.test(lower);
  return `${first}'${endsVowel ? "y" : ""}${back ? "a" : "e"}`;
}
