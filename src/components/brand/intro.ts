"use client";

import { useSyncExternalStore } from "react";

/**
 * Açılış animasyonu ile sayfa animasyonlarını senkronlar.
 * Splash bittiğinde (ya da hiç oynamadığında) `markIntroDone()` çağrılır;
 * `useIntroReady()` kullanan bileşenler o anda sahneye girer.
 */
const EVENT = "gunce:intro-done";
let done = false;

export function markIntroDone() {
  if (done) return;
  done = true;
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export function useIntroReady() {
  return useSyncExternalStore(
    subscribe,
    () => done,
    () => false,
  );
}

const noop = () => () => {};
/** İstemcide true, sunucuda false — tarih/saat gibi sunucuda bilinemeyen içerik için. */
export function useMounted() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
