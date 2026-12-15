/**
 * Davetler — ŞİMDİLİK SAHTE.
 * Ekip sayfasında kişi eklenince davet bilgisi linkin içine (base64url) yazılır; böylece
 * sunucu olmadan da /davet/<kod> doğru kişiyi gösterebilir.
 * TODO(Aşama 1): `Invite` tablosu — kod rastgele ve tek kullanımlık olacak, bilgiler sunucudan okunacak.
 */
export type InviteRole = "EMPLOYEE" | "MANAGER";

export type Invite = {
  name: string;
  email: string;
  title: string;
  role: InviteRole;
  branch: string;
  /** Daveti gönderen */
  by: string;
  /** Son geçerlilik (ms) */
  exp: number;
};

export type InviteLookup =
  | { status: "ok"; invite: Invite }
  | { status: "expired"; invite: Invite }
  | { status: "invalid" };

export const INVITE_DAYS = 7;
const DAY = 86_400_000;

const BRANCHES: Record<string, string> = { nev: "Nevşehir", ant: "Antalya" };
export const branchName = (id: string) => BRANCHES[id] ?? id;
export const roleName = (r: InviteRole) => (r === "MANAGER" ? "Şube Müdürü" : "Çalışan");

/** Denemek için: /davet/ornek ve /davet/suresi-dolmus */
function demo(code: string, now: number): InviteLookup | undefined {
  const base = {
    name: "Deniz Yıldız",
    email: "deniz@guzelteknoloji.com",
    title: "Frontend Geliştirici",
    role: "EMPLOYEE" as const,
    branch: "nev",
    by: "Murat Yılmaz",
  };
  if (code === "ornek") return { status: "ok", invite: { ...base, exp: now + 5 * DAY } };
  if (code === "suresi-dolmus") return { status: "expired", invite: { ...base, exp: now - 2 * DAY } };
}

function toB64Url(text: string) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(code: string) {
  const b64 = code.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeInvite(i: Invite) {
  return toB64Url(JSON.stringify([i.name, i.email, i.title, i.role, i.branch, i.by, i.exp]));
}

export function readInvite(code: string, now: number): InviteLookup {
  const d = demo(code, now);
  if (d) return d;
  try {
    const [name, email, title, role, branch, by, exp] = JSON.parse(fromB64Url(code)) as [
      string,
      string,
      string,
      InviteRole,
      string,
      string,
      number,
    ];
    if (!name || !email || typeof exp !== "number") return { status: "invalid" };
    const invite = { name, email, title, role, branch, by, exp };
    return exp < now ? { status: "expired", invite } : { status: "ok", invite };
  } catch {
    return { status: "invalid" };
  }
}

export function newInviteCode(p: Omit<Invite, "exp">, now: number) {
  return encodeInvite({ ...p, exp: now + INVITE_DAYS * DAY });
}
