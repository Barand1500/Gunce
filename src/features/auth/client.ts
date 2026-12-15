"use client";

import { useSyncExternalStore } from "react";

/*
 * Giriş ekranlarının küçük istemci yardımcıları.
 * Arama parametreleri `useSearchParams` yerine buradan okunur: önbellekli (PPR) sayfada
 * Suspense sınırı gerektirmez, sunucuda null döner, istemcide gerçek değeri verir.
 */

const noop = () => () => {};

/** URL'deki ?anahtar=değer (sunucuda null). */
export function useQueryParam(key: string) {
  return useSyncExternalStore(
    noop,
    () => new URLSearchParams(window.location.search).get(key),
    () => null,
  );
}

/** Saat: her saniye yenilenir; sunucuda 0 döner (yer tutucu gösterilsin). */
function subscribeSecond(cb: () => void) {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
}
export function useClock() {
  return useSyncExternalStore(
    subscribeSecond,
    () => Math.floor(Date.now() / 1000) * 1000,
    () => 0,
  );
}

/** Şu an (dakika hassasiyetinde); sunucuda 0. Süre kontrolleri için. */
export function useNowMinute() {
  return useSyncExternalStore(
    noop,
    () => Math.floor(Date.now() / 60_000) * 60_000,
    () => 0,
  );
}

/*
 * Son giriş yapılan e-posta: "Oturumun kapandı" ekranında kimin döneceğini bilmek için.
 * Yalnızca e-posta saklanır; şifre asla tarayıcıya yazılmaz.
 * TODO(Aşama 1): oturum süresi dolunca sunucu bu bilgiyi imzalı bir çerezle hatırlayacak.
 */
const LAST_EMAIL = "gunce-last-email";

export function rememberEmail(email: string) {
  try {
    if (email.trim()) localStorage.setItem(LAST_EMAIL, email.trim().toLocaleLowerCase("tr"));
  } catch {}
}

function readLastEmail() {
  try {
    return localStorage.getItem(LAST_EMAIL);
  } catch {
    return null;
  }
}
export function useLastEmail() {
  return useSyncExternalStore(noop, readLastEmail, () => null);
}

/** "deniz.yildiz@..." → "Deniz" */
export function nameFromEmail(email: string) {
  const p = email.split("@")[0]?.split(/[._-]/)[0] ?? "";
  return p ? p[0].toLocaleUpperCase("tr") + p.slice(1) : "";
}

/*
 * Davetten karşılamaya geçerken kişinin adı (sekme kapanınca silinir).
 * TODO(Aşama 1): oturumdaki kullanıcıdan okunacak.
 */
const WELCOME = "gunce-welcome-person";
export type WelcomePerson = { name: string; title?: string; branch?: string };

export function setWelcomePerson(p: WelcomePerson) {
  try {
    sessionStorage.setItem(WELCOME, JSON.stringify(p));
  } catch {}
}
function readWelcomeRaw() {
  try {
    return sessionStorage.getItem(WELCOME);
  } catch {
    return null;
  }
}
export function useWelcomePerson(): WelcomePerson | null {
  const raw = useSyncExternalStore(noop, readWelcomeRaw, () => null);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WelcomePerson;
  } catch {
    return null;
  }
}

/** ?geri= yalnızca uygulama içi bir yol olabilir (başka siteye yönlendirme açığı olmasın). */
export function safeBack(v: string | null | undefined) {
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/panel";
}
