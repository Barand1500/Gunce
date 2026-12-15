"use client";

import { useState } from "react";
import { signOut } from "./actions";
import { rememberEmail } from "./client";

/**
 * Çıkış: oturum sunucuda kapatılır, sonra sayfa tamamen yenilenerek giriş ekranına gidilir
 * (tarayıcıdaki geçici durum da sıfırlansın diye).
 */
export function useSignOut(email?: string) {
  const [pending, setPending] = useState(false);
  const run = async () => {
    if (pending) return;
    setPending(true);
    if (email) rememberEmail(email);
    await signOut();
    window.location.assign(email ? `/giris?e=${encodeURIComponent(email)}` : "/giris");
  };
  return { signOut: run, pending };
}
