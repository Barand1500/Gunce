"use client";

/**
 * Toplantı kimliği: oturumdaki kişi. Sekme kimliği (sid) aynı kişinin birden çok
 * sekmesini birbirinden ayırır.
 */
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

export function resolveIdentity(viewer: U): U {
  return viewer;
}
