"use client";

import { getEngine } from "./engine";

/**
 * Toplantı kimliği.
 *
 * ⚠️ GEÇİCİ: Giriş sistemi gelene kadar (Aşama 1) kimlik oturumdan değil, buradan gelir.
 * Varsayılan: oturumdaki kişi (şimdilik patron). Test için `?as=u-ahmet` ya da lobideki
 * "Kim olarak katıl" seçimi bu sekmeye özel başka bir kişi seçer (sessionStorage).
 */

const AS_KEY = "gunce-meet-as";
const SID_KEY = "gunce-meet-sid";

type U = { id: string; name: string };

export function sessionSid() {
  let sid = sessionStorage.getItem(SID_KEY);
  if (!sid) {
    sid = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(SID_KEY, sid);
  }
  return sid;
}

export function resolveIdentity(viewer: U, users: U[]): U {
  const fromUrl = new URLSearchParams(window.location.search).get("as");
  if (fromUrl && users.some((u) => u.id === fromUrl)) sessionStorage.setItem(AS_KEY, fromUrl);
  const as = sessionStorage.getItem(AS_KEY);
  return users.find((u) => u.id === as) ?? viewer;
}

export function switchIdentity(user: U, users: U[]) {
  sessionStorage.setItem(AS_KEY, user.id);
  // Yeni kişi = yeni sekme kimliği (eski kişinin kaydı sunucuda düşer)
  sessionStorage.removeItem(SID_KEY);
  getEngine().connect({ userId: user.id, name: user.name }, sessionSid(), users);
}
