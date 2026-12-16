"use client";

import { useMedia } from "./use-media";

/**
 * "Hareketi azalt" tercihi — hidrasyon güvenli.
 *
 * motion/react'in `useReducedMotion`'ı tarayıcıdaki ilk çizimde gerçek değeri döndürür; sunucu ise
 * hep `false` çizer. Tercih açıkken ilk çizimler uyuşmaz (hidrasyon hatası). Bu kanca hidrasyon
 * sırasında sunucuyla aynı (`false`) döner, hemen ardından gerçek değere geçer ve tercih
 * değişince kendiliğinden güncellenir. Uygulamada `useReducedMotion` yerine bunu kullan.
 */
export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");
