"use client";

import { AnimatePresence, motion } from "motion/react";
import { Copy, ExternalLink, Link2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { useDesk, type DeskLink } from "../store";

/**
 * Yer imlerim: müşteri panelleri, sunucu adresleri, dokümanlar — bir kartlıkta.
 * Yalnızca http/https adresleri kabul edilir. Simge dış servisten çekilmez (adresler özel kalsın):
 * başlığın ilk harfi, paletten bir renkle.
 */

const TONES = ["bg-chart-1/15 text-chart-1", "bg-chart-3/15 text-chart-3", "bg-chart-4/15 text-chart-4", "bg-chart-2/25 text-paper-ink", "bg-primary/12 text-primary"];

function toneOf(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 17 + id.charCodeAt(i)) | 0;
  return TONES[Math.abs(h) % TONES.length];
}

/** Kullanıcının yazdığı adresi düzeltir; geçersizse ya da http(s) değilse null */
export function normalizeUrl(raw: string): URL | null {
  const t = raw.trim();
  if (!t || /\s/.test(t)) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname.includes(".") && u.hostname !== "localhost") return null;
    return u;
  } catch {
    return null;
  }
}

const hostOf = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export function LinksTray() {
  const links = useDesk((s) => s.links);
  const addLink = useDesk((s) => s.addLink);
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const parsed = normalizeUrl(url);

  const save = () => {
    if (!parsed) return;
    const host = parsed.host.replace(/^www\./, "");
    addLink({ url: parsed.toString(), title: title.trim() || host });
    setUrl("");
    setTitle("");
    setAdding(false);
  };

  return (
    <section aria-label="Yer imlerim" className="relative pt-3">
      {/* Kartlık sekmesi */}
      <span className="absolute top-0 left-5 flex h-6 items-center gap-1.5 rounded-t-lg bg-paper px-3 text-xs font-semibold text-paper-ink/75">
        <Link2 className="size-3.5" /> Yer imlerim
      </span>
      <div className="rounded-[16px] rounded-tl-md bg-paper p-2 text-paper-ink shadow-[0_1px_1px_rgb(var(--shadow-color)/0.05),0_12px_24px_-16px_rgb(var(--shadow-color)/0.45)]">
        <ul>
          <AnimatePresence initial={false}>
            {links.map((l) => (
              <LinkRow key={l.id} link={l} />
            ))}
          </AnimatePresence>
        </ul>
        {links.length === 0 && !adding && (
          <p className="px-2 py-3 text-sm text-paper-ink/55">Müşteri panelleri, sunucu adresleri… sık açtıklarını buraya koy.</p>
        )}

        <AnimatePresence initial={false} mode="wait">
          {adding ? (
            <motion.form
              key="form"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
              className="overflow-hidden"
            >
              <div className="space-y-1.5 px-1 pt-1.5 pb-1">
                <input
                  autoFocus
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
                  placeholder="Adres: panel.ornek.com"
                  aria-label="Adres"
                  inputMode="url"
                  className={cn(
                    "h-9 w-full rounded-lg border bg-background/60 px-3 text-sm text-foreground outline-none",
                    url && !parsed ? "border-destructive/60" : "border-input focus:border-primary",
                  )}
                />
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
                  placeholder={parsed ? `Ad (boş kalırsa ${parsed.host.replace(/^www\./, "")})` : "Ad (isteğe bağlı)"}
                  aria-label="Ad"
                  className="h-9 w-full rounded-lg border border-input bg-background/60 px-3 text-sm text-foreground outline-none focus:border-primary"
                />
                <div className="flex items-center justify-end gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setAdding(false)}
                    className="h-8 rounded-full px-3 text-xs font-medium text-paper-ink/60 hover:bg-paper-line/60"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={!parsed}
                    className="h-8 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground disabled:opacity-40"
                  >
                    Ekle
                  </button>
                </div>
              </div>
            </motion.form>
          ) : (
            <motion.button
              key="add"
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={() => setAdding(true)}
              className="mt-0.5 flex h-9 w-full items-center gap-2 rounded-lg px-2 text-sm font-medium text-paper-ink/60 transition-colors hover:bg-paper-line/50 hover:text-paper-ink"
            >
              <Plus className="size-4" /> Bağlantı ekle
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

function LinkRow({ link }: { link: DeskLink }) {
  const removeLink = useDesk((s) => s.removeLink);
  const restoreLink = useDesk((s) => s.restoreLink);
  const toast = useWorkspace((s) => s.toast);
  const [copied, setCopied] = useState(false);
  const safe = normalizeUrl(link.url);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      toast("Kopyalanamadı", "info");
    }
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, height: 0 }}
      className="group/link flex min-h-11 items-center gap-2.5 rounded-lg px-1.5 transition-colors hover:bg-paper-line/45"
    >
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg font-display text-sm font-bold uppercase", toneOf(link.id))}>
        {link.title.trim().charAt(0) || "•"}
      </span>
      {safe ? (
        <a href={safe.toString()} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1">
          <span className="flex items-center gap-1 truncate text-sm font-medium">
            {link.title}
            <ExternalLink className="size-3 shrink-0 opacity-0 transition-opacity group-hover/link:opacity-50" />
          </span>
          <span className="block truncate text-xs text-paper-ink/55">{hostOf(link.url)}</span>
        </a>
      ) : (
        <span className="min-w-0 flex-1 truncate text-sm text-paper-ink/55">{link.title}</span>
      )}
      <button
        type="button"
        onClick={copy}
        aria-label="Adresi kopyala"
        title={copied ? "Kopyalandı" : "Adresi kopyala"}
        className="grid size-8 shrink-0 place-items-center rounded-full text-paper-ink/55 transition-opacity hover:bg-paper-line/70 hover:text-paper-ink lg:opacity-0 lg:group-hover/link:opacity-100 lg:focus-visible:opacity-100"
      >
        <AnimatePresence mode="wait" initial={false}>
          {copied ? (
            <motion.span key="ok" initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="text-[11px] font-semibold text-success">
              ✓
            </motion.span>
          ) : (
            <motion.span key="copy" initial={{ scale: 0.6 }} animate={{ scale: 1 }}>
              <Copy className="size-3.5" />
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <button
        type="button"
        onClick={() => {
          const l = removeLink(link.id);
          if (l) toast(`“${l.title}” kaldırıldı`, "info", { label: "Geri al", run: () => restoreLink(l) });
        }}
        aria-label="Kaldır"
        title="Kaldır"
        className="grid size-8 shrink-0 place-items-center rounded-full text-paper-ink/55 transition-opacity hover:bg-destructive/10 hover:text-destructive lg:opacity-0 lg:group-hover/link:opacity-100 lg:focus-visible:opacity-100"
      >
        <Trash2 className="size-3.5" />
      </button>
    </motion.li>
  );
}

