"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";
import { rememberEmail } from "@/features/auth/client";
import { useMeetStore } from "@/features/meet/store";
import { Mascot } from "@/features/tour/mascot";
import { useSettings } from "@/stores/settings";
import { useShell } from "./shell-context";

/*
 * Boşta kalınca kilit.
 *  • Fare, klavye, dokunma, kaydırma "buradayım" sayılır. Son hareket tüm sekmelerde ortaktır
 *    (localStorage + BroadcastChannel): bir sekmede çalışırken diğeri kilitlenmez.
 *  • Süre dolmadan bir dakika önce Güni nazikçe uyarır: "Buradayım" demek yeter.
 *  • Süre dolunca oturum sunucuda kapatılır ve "Oturumun uykuya daldı" ekranı açılır;
 *    tekrar giriş yapınca kişi kaldığı sayfaya döner.
 *  • Toplantıdayken ve bakış modundayken kilitlenmez.
 * Süreyi patron Ayarlar → Güvenlik'ten seçer. TODO(Aşama 7): sunucu da aynı süreyi uygulayacak.
 * Geliştirmede denemek için: localStorage "gunce-idle-test-ms" (ör. 20000 = 20 sn).
 */

const ACTIVE_KEY = "gunce-active-at";
const CHANNEL = "gunce-idle";
const isDev = process.env.NODE_ENV !== "production";

function readShared() {
  try {
    return Number(localStorage.getItem(ACTIVE_KEY)) || 0;
  } catch {
    return 0;
  }
}

function testLimit() {
  if (!isDev) return 0;
  try {
    return Number(localStorage.getItem("gunce-idle-test-ms")) || 0;
  } catch {
    return 0;
  }
}

export function IdleLock() {
  const { viewer, impersonator } = useShell();
  const idleMin = useSettings((s) => s.security.idleMin);
  const inMeeting = useMeetStore((s) => !!s.room);
  const [left, setLeft] = useState<number | null>(null);
  const last = useRef(0);
  const locking = useRef(false);
  const chan = useRef<BroadcastChannel | null>(null);

  const off = !!impersonator || inMeeting;
  const enabled = !off && (idleMin > 0 || testLimit() > 0);

  useEffect(() => {
    const limit = testLimit() || idleMin * 60_000;
    // Kapalıyken uyarı zaten çizilmez (aşağıdaki "enabled"); açılınca active() sıfırlar
    if (off || !limit) return;
    // Uyarı penceresi: bir dakika (çok kısa deneme sürelerinde sürenin üçte biri)
    const warn = Math.min(60_000, Math.floor(limit / 3));
    last.current = Math.max(readShared(), Date.now());

    const lock = () => {
      if (locking.current) return;
      locking.current = true;
      setLeft(null);
      const back = window.location.pathname + window.location.search;
      rememberEmail(viewer.email);
      chan.current?.postMessage({ t: "lock" });
      void signOut().finally(() => {
        // Tam yenileme: oturum çerezi silindi, istemci önbelleği de gitmeli
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- bilerek tam yenileme
        window.location.href = `/oturum-bitti?geri=${encodeURIComponent(back)}`;
      });
    };

    /** Süre dolduysa kilitler; dolmadıysa kalan süreyi günceller. */
    const check = () => {
      if (locking.current) return true;
      const idle = Date.now() - Math.max(last.current, readShared());
      if (idle >= limit) {
        lock();
        return true;
      }
      const remain = limit - idle;
      setLeft(remain <= warn ? Math.ceil(remain / 1000) : null);
      return false;
    };

    let wrote = 0;
    const active = () => {
      // Geri dönüldüğünde süre çoktan dolmuşsa önce kilitle (hareket süreyi sıfırlamasın)
      if (check()) return;
      const now = Date.now();
      last.current = now;
      setLeft(null);
      if (now - wrote > 4000) {
        wrote = now;
        try {
          localStorage.setItem(ACTIVE_KEY, String(now));
        } catch {}
        chan.current?.postMessage({ t: "active", at: now });
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") active();
    };

    try {
      chan.current = new BroadcastChannel(CHANNEL);
      chan.current.onmessage = (e: MessageEvent<{ t: string; at?: number }>) => {
        if (e.data?.t === "active" && e.data.at) {
          last.current = Math.max(last.current, e.data.at);
          setLeft(null);
        }
        if (e.data?.t === "lock" && !locking.current) {
          locking.current = true;
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- bilerek tam yenileme
          window.location.href = `/oturum-bitti?geri=${encodeURIComponent(window.location.pathname + window.location.search)}`;
        }
      };
    } catch {}

    const events = ["mousemove", "mousedown", "keydown", "touchstart", "wheel", "scroll"] as const;
    events.forEach((ev) => window.addEventListener(ev, active, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", onVisible);
    active();
    const t = setInterval(check, 1000);
    return () => {
      clearInterval(t);
      events.forEach((ev) => window.removeEventListener(ev, active, { capture: true }));
      document.removeEventListener("visibilitychange", onVisible);
      chan.current?.close();
      chan.current = null;
    };
  }, [idleMin, off, viewer.email]);

  return (
    <AnimatePresence>
      {enabled && left !== null && (
        <motion.div
          role="alertdialog"
          aria-live="assertive"
          aria-label="Kilitlenmek üzere"
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 320, damping: 26 }}
          className="fixed inset-x-3 bottom-24 z-[70] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-card/95 p-3 pr-4 shadow-soft backdrop-blur-md sm:bottom-6"
        >
          <Mascot mood="sleep" size={44} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Bir süredir sessizsin.</p>
            <p className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground tabular-nums">{left}</span> saniye içinde güvenlik için
              kilitleyeceğim.
            </p>
          </div>
          <Button
            size="sm"
            className="shrink-0 rounded-full px-4"
            onClick={() => {
              last.current = Date.now();
              try {
                localStorage.setItem(ACTIVE_KEY, String(last.current));
              } catch {}
              chan.current?.postMessage({ t: "active", at: last.current });
              setLeft(null);
            }}
          >
            Buradayım
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
