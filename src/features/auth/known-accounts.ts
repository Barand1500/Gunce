"use client";

import { useSyncExternalStore } from "react";

/*
 * "Bu cihazda kimler var" — bu tarayıcıdan giriş yapmış kişiler (en fazla 5).
 * Yalnızca ad, e-posta ve avatar saklanır; şifre, belirteç ya da oturum bilgisi ASLA yazılmaz.
 * Giriş ekranında avatar olarak görünür: dokununca e-posta dolar, sadece şifre kalır.
 */

export type KnownAccount = { name: string; email: string; avatar?: string; at: number };

const KEY = "gunce-known-accounts";
const MAX = 5;
const EVENT = "gunce-known-accounts";

function read(): KnownAccount[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => x && typeof x.email === "string" && typeof x.name === "string") : [];
  } catch {
    return [];
  }
}

function write(list: KnownAccount[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    window.dispatchEvent(new Event(EVENT));
  } catch {}
}

/** Giriş yapan kişiyi listenin başına alır (aynı e-posta varsa günceller). */
export function rememberAccount(a: { name: string; email: string; avatar?: string }) {
  const email = a.email.trim().toLocaleLowerCase("tr");
  if (!email) return;
  const prev = read();
  const same = prev.find((x) => x.email === email);
  if (same && same.name === a.name && same.avatar === a.avatar && prev[0]?.email === email) return;
  write([{ name: a.name, email, avatar: a.avatar, at: Date.now() }, ...prev.filter((x) => x.email !== email)]);
}

export function forgetAccount(email: string) {
  write(read().filter((x) => x.email !== email));
}

let cache: { raw: string | null; list: KnownAccount[] } = { raw: null, list: [] };
function snapshot() {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {}
  if (raw !== cache.raw) cache = { raw, list: read() };
  return cache.list;
}
const EMPTY: KnownAccount[] = [];

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Bu cihazda daha önce giriş yapmış kişiler (sunucuda boş liste). */
export function useKnownAccounts() {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}
