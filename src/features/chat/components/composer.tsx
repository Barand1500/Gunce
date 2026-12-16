"use client";

import { AnimatePresence, motion } from "motion/react";
import { Hourglass, MessageSquareQuote, MonitorPlay, Paperclip, Play, Plus, RotateCcw, SendHorizontal, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useViewOnly } from "@/components/shell/view-as";
import { FileTypeIcon } from "@/components/ui/file-icon";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AttachmentKind } from "@/server/types";
import { chatDaysLabel, limitMb, MB, useSettings } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { QuietPrompt, QuietRemembered } from "@/features/quiet/components";
import type { QuietInfo } from "@/features/quiet/model";
import { EMOJIS, useChat } from "../store";
import { clipTime, RecorderPill, useCanRecord, useScreenRecorder, type RecordedClip } from "./screen-recorder";

/** Gönderilmeyi bekleyen ek (önizleme adresi oturum boyunca geçerli) */
export type Pending = {
  id: string;
  kind: AttachmentKind;
  name: string;
  size: number;
  url: string;
  /** "Bak şuna" ekran kaydı: süre (sn) ve ilk kare */
  clip?: number;
  poster?: string;
};
export type Draft = { body: string; files: Pending[] };

/**
 * Gönderim biçimi (Sessiz saatler):
 * normal · queue: mesai başında iletilmek üzere sıraya · quiet: şimdi gider, bildirimi mesai başında · urgent: hemen bildirir
 */
export type SendMode = "normal" | "queue" | "quiet" | "urgent";

const MAX_FILES = 10;

export function kindOf(f: File): AttachmentKind {
  if (f.type.startsWith("image/")) return "IMAGE";
  if (f.type.startsWith("video/")) return "VIDEO";
  return "FILE";
}

/**
 * Ek taslağı: düğme, sürükle-bırak ve yapıştırma aynı yoldan geçer.
 * Sınırlar Ayarlar › Depolama'dan (dosya / video başına MB).
 */
export function useAttachDraft() {
  const [files, setFiles] = useState<Pending[]>([]);
  const storage = useSettings((s) => s.storage);
  const toast = useWorkspace((s) => s.toast);

  const add = useCallback(
    (list: FileList | File[]) => {
      const next: Pending[] = [];
      for (const f of Array.from(list)) {
        const kind = kindOf(f);
        const max = limitMb(storage, kind);
        const name = f.name && f.name !== "image.png" ? f.name : "ekran-goruntusu.png";
        if (f.size > max * MB) {
          toast(`${name} biraz fazla büyük 🙈 En fazla ${max} MB olabilir.`, "info");
          continue;
        }
        next.push({ id: crypto.randomUUID(), kind, name, size: f.size, url: URL.createObjectURL(f) });
      }
      if (!next.length) return;
      setFiles((cur) => {
        const all = [...cur, ...next];
        if (all.length > MAX_FILES) toast(`Tek seferde en fazla ${MAX_FILES} dosya`, "info");
        return all.slice(0, MAX_FILES);
      });
    },
    [storage, toast],
  );

  const remove = useCallback((id: string) => {
    setFiles((cur) => {
      const gone = cur.find((x) => x.id === id);
      if (gone) URL.revokeObjectURL(gone.url);
      return cur.filter((x) => x.id !== id);
    });
  }, []);

  /** Hazır bir eki doğrudan ekle (ekran kaydı gibi) */
  const put = useCallback((p: Pending) => setFiles((cur) => [...cur, p].slice(-MAX_FILES)), []);

  // Gönderilen eklerin adresleri mesajlarda yaşamaya devam eder: iptal edilmez
  const clear = useCallback(() => setFiles([]), []);
  return { files, add, remove, clear, put };
}
export type AttachDraft = ReturnType<typeof useAttachDraft>;

/** Mesaj yazma alanı: kendiliğinden uzayan metin, emoji, hazır yanıtlar, dosya ekleme (düğme / yapıştır). */
/**
 * Klavye ipucu yalnızca ilk birkaç mesajda görünür; sonra yer kaplamasın.
 * Sayaç tarayıcıda durur (sunucuda gizli başlar: hidrasyon uyuşmazlığı olmaz).
 */
const HINT_KEY = "gunce-chat-hint";
const HINT_MAX = 5;
const hintListeners = new Set<() => void>();
const hintSent = () => Number(localStorage.getItem(HINT_KEY) ?? 0) || 0;
function useHintSent() {
  return useSyncExternalStore(
    (cb) => {
      hintListeners.add(cb);
      return () => hintListeners.delete(cb);
    },
    hintSent,
    () => HINT_MAX,
  );
}
function countHint() {
  const n = hintSent();
  if (n >= HINT_MAX) return;
  localStorage.setItem(HINT_KEY, String(n + 1));
  hintListeners.forEach((cb) => cb());
}

export function Composer({
  onSend,
  placeholder,
  attach,
  quiet,
  inject,
}: {
  onSend: (d: Draft, mode: SendMode) => void;
  placeholder: string;
  attach: AttachDraft;
  /** Karşı taraf (ya da ekibin çoğu) mesai dışındaysa: gönderirken nazikçe sorulur */
  quiet?: QuietInfo | null;
  /** Dışarıdan metin koy (bekleyen mesajı düzenle): n her seferinde değişir */
  inject?: { text: string; n: number };
}) {
  const [text, setText] = useState("");
  // Düzenlenmek üzere geri gelen metin yazma alanına konur
  const [seenInject, setSeenInject] = useState(inject?.n);
  if (inject && inject.n !== seenInject) {
    setSeenInject(inject.n);
    setText(inject.text);
  }
  /** Mesai dışı sorusu açıkken gönderilmeyi bekleyen metin */
  const [ask, setAsk] = useState<string | null>(null);
  /** Bu konuşmada verilen cevap, mesai başlayana kadar hatırlanır */
  const [remember, setRemember] = useState<{ mode: "queue" | "now"; until: number } | null>(null);
  const remembered = quiet && remember && remember.until === quiet.next.getTime() ? remember : null;
  const [quickOpen, setQuickOpen] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const quickRef = useRef<HTMLDivElement>(null);
  const chatDays = useSettings((s) => s.storage.chatDays);
  const storage = useSettings((s) => s.storage);
  const toast = useWorkspace((s) => s.toast);
  const { files } = attach;
  const ready = text.trim().length > 0 || files.length > 0;

  // "Bak şuna": ekran kaydı bitince bekleyen eklere düşer
  const canRecord = useCanRecord();
  const showHint = useHintSent() < HINT_MAX;
  const onClip = useCallback(
    (c: RecordedClip) => {
      const max = limitMb(storage, "VIDEO");
      if (c.size > max * MB) {
        URL.revokeObjectURL(c.url);
        toast(`Kayıt ${formatBytes(c.size)} oldu, sınır ${max} MB 🙈 Biraz daha kısa çekelim mi?`, "info");
        return;
      }
      attach.put({
        id: crypto.randomUUID(),
        kind: "VIDEO",
        name: `Ekran kaydı · ${clipTime(c.duration)}`,
        size: c.size,
        url: c.url,
        clip: c.duration,
        poster: c.poster,
      });
    },
    [attach, storage, toast],
  );
  const rec = useScreenRecorder(onClip);

  // Metne göre yükseklik (en fazla ~6 satır)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 148)}px`;
  }, [text]);

  useEffect(() => {
    if (!quickOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!quickRef.current?.contains(e.target as Node)) setQuickOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [quickOpen]);

  const viewOnly = useViewOnly();
  const dispatch = (body: string, mode: SendMode) => {
    // Hızlı emoji yazılan taslağı ve ekleri silmesin: yalnız yazma alanındaki metin gönderildiyse temizlenir
    const fromDraft = body === text;
    onSend({ body: body.trim(), files: fromDraft ? files : [] }, mode);
    countHint();
    if (fromDraft) {
      setText("");
      attach.clear();
    }
    setAsk(null);
    ref.current?.focus();
  };
  const send = (body = text) => {
    if (!body.trim() && !files.length) return;
    // Bakış modunda (patron başkasının gözünden bakarken) mesaj gönderilmez
    if (viewOnly.guard()) return;
    if (quiet) {
      // Sessiz saatler: önce sorulur; cevap verildiyse aynı yoldan devam
      if (remembered) return dispatch(body, remembered.mode === "queue" ? "queue" : "quiet");
      setAsk(body);
      return;
    }
    dispatch(body, "normal");
  };
  const choose = (mode: "queue" | "quiet" | "urgent") => {
    if (ask === null) return;
    if (quiet && mode !== "urgent") setRemember({ mode: mode === "queue" ? "queue" : "now", until: quiet.next.getTime() });
    dispatch(ask, mode);
  };

  return (
    <div className="shrink-0 border-t border-border bg-card/80 px-3 pt-2 pb-3 backdrop-blur-md lg:px-4">
      {/* Emoji kısayolları + hazır yanıtlar (menü kaydırılan şeridin dışında: kırpılmasın) */}
      <div className="mb-2 flex items-center gap-2">
        <div className="scrollbar-none flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {EMOJIS.map((e) => (
            <motion.button
              key={e}
              type="button"
              whileHover={{ y: -2, scale: 1.12 }}
              whileTap={{ scale: 0.85 }}
              onClick={() => send(e)}
              className="grid size-8 shrink-0 place-items-center rounded-full text-lg transition-colors hover:bg-muted"
              aria-label={`${e} gönder`}
            >
              {e}
            </motion.button>
          ))}
        </div>
        <div ref={quickRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setQuickOpen((v) => !v)}
            aria-expanded={quickOpen}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
              quickOpen && "border-primary/40 bg-primary/10 text-foreground",
            )}
          >
            <MessageSquareQuote className="size-3.5" />
            Hazır yanıtlar
          </button>
          <AnimatePresence>
            {quickOpen && (
              <QuickReplies
                onUse={(q) => {
                  setQuickOpen(false);
                  setText((t) => (t.trim() ? `${t.trimEnd()} ${q}` : q));
                  requestAnimationFrame(() => ref.current?.focus());
                }}
                onSend={(q) => {
                  setQuickOpen(false);
                  send(q);
                }}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Sessiz saatler: mesai dışındakine yazarken */}
      {quiet && (
        <QuietPrompt
          open={ask !== null}
          line={quiet.line}
          nextLabel={quiet.nextLabel}
          group={quiet.group}
          onQueue={() => choose("queue")}
          onNow={() => choose("quiet")}
          onUrgent={() => choose("urgent")}
          onCancel={() => {
            setAsk(null);
            ref.current?.focus();
          }}
        />
      )}
      {quiet && remembered && ask === null && (
        <QuietRemembered mode={remembered.mode} nextLabel={quiet.nextLabel} onReset={() => setRemember(null)} />
      )}

      {/* Gönderilmeyi bekleyen ekler */}
      <AnimatePresence initial={false}>
        {files.length > 0 && (
          <motion.div
            key="pending"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="scrollbar-none flex items-end gap-4 overflow-x-auto px-1 pt-2.5 pb-1">
              <AnimatePresence initial={false}>
                {files.map((f, i) =>
                  f.clip ? (
                    <PendingClip
                      key={f.id}
                      f={f}
                      onRemove={() => attach.remove(f.id)}
                      onRetake={() => {
                        attach.remove(f.id);
                        void rec.start();
                      }}
                      onSend={() => send()}
                    />
                  ) : (
                    <PendingItem key={f.id} f={f} index={i} onRemove={() => attach.remove(f.id)} />
                  ),
                )}
              </AnimatePresence>
            </div>
            <p className="mb-2 flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
              <Hourglass className="size-3" />
              {chatDays
                ? `Ekler sohbette ${chatDaysLabel(chatDays)} kalır. Kalıcı olsun istersen sonra Dosyalar'a kaydet.`
                : "Ekler sohbette süresiz kalır."}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-end gap-2">
        <motion.button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Dosya ekle"
          title="Dosya ekle · sürükle-bırak ya da yapıştır da olur"
          whileHover={{ rotate: -18 }}
          whileTap={{ scale: 0.88 }}
          className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Paperclip className="size-5" />
        </motion.button>
        {canRecord && (
          <motion.button
            type="button"
            onClick={() => void rec.start()}
            disabled={rec.phase !== "idle"}
            aria-label="Bak şuna: ekranını kaydet"
            title="Bak şuna · 30 saniyelik ekran kaydı"
            whileTap={{ scale: 0.88 }}
            className="group/bak relative hidden size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 lg:grid"
          >
            <MonitorPlay className="size-5" />
            <span className="absolute top-2.5 right-2.5 size-1.5 scale-0 rounded-full bg-destructive transition-transform group-hover/bak:scale-100" />
          </motion.button>
        )}
        <RecorderPill rec={rec} />
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) attach.add(e.target.files);
            e.target.value = "";
          }}
        />
        <textarea
          ref={ref}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            // Panodan dosya/görsel (ekran görüntüsü) yapıştırılırsa eke dönüşür
            if (e.clipboardData.files.length) {
              e.preventDefault();
              attach.add(e.clipboardData.files);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={placeholder}
          className="max-h-[148px] min-h-11 flex-1 resize-none rounded-[1.4rem] border border-border bg-background px-4 py-2.5 text-sm leading-6 outline-none placeholder:text-muted-foreground focus:border-primary/50 focus-visible:outline-none"
        />
        <motion.button
          type="button"
          onClick={() => send()}
          disabled={!ready}
          aria-label="Gönder"
          animate={{ rotate: ready ? 0 : -45, scale: ready ? 1 : 0.9 }}
          whileTap={ready ? { scale: 0.85 } : undefined}
          transition={{ type: "spring", stiffness: 420, damping: 22 }}
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-full transition-[background,color,box-shadow] duration-300",
            ready ? "text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)]" : "bg-muted text-muted-foreground",
          )}
          style={ready ? { background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" } : undefined}
        >
          <SendHorizontal className="size-[18px]" />
        </motion.button>
      </div>
      {showHint && (
        <p className="mt-1.5 hidden truncate pl-14 text-[11px] text-muted-foreground lg:block">
          Enter gönderir · Shift+Enter yeni satır · dosyayı buraya bırakabilirsin
        </p>
      )}
    </div>
  );
}

/** Bekleyen ek: görsel küçük resimle, diğerleri belge simgesiyle. Kâğıt gibi düşerek gelir. */
function PendingItem({ f, index, onRemove }: { f: Pending; index: number; onRemove: () => void }) {
  const tilt = index % 2 ? 3 : -3;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -16, rotate: tilt * 3, scale: 0.8 }}
      animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.6, y: 8 }}
      transition={{ type: "spring", stiffness: 420, damping: 20 }}
      className="relative flex shrink-0 items-center gap-2.5"
    >
      {f.kind === "IMAGE" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={f.url} alt={f.name} className="size-14 rounded-xl border border-border object-cover shadow-sm" />
      ) : (
        <FileTypeIcon name={f.name} kind={f.kind} size="md" />
      )}
      {f.kind !== "IMAGE" && (
        <span className="max-w-[9rem] min-w-0">
          <span className="block truncate text-xs font-medium" title={f.name}>
            {f.name}
          </span>
          <span className="block font-mono text-[10px] text-muted-foreground">{formatBytes(f.size)}</span>
        </span>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${f.name} kaldır`}
        className={cn(
          "absolute -top-2 grid size-5 place-items-center rounded-full bg-foreground text-background shadow-soft transition-transform hover:scale-110",
          f.kind === "IMAGE" ? "left-11" : "left-8",
        )}
      >
        <X className="size-3" />
      </button>
    </motion.div>
  );
}

/** Bekleyen ekran kaydı: ilk kare, süre ve boyut; gönder, tekrar çek ya da sil. */
function PendingClip({
  f,
  onRemove,
  onRetake,
  onSend,
}: {
  f: Pending;
  onRemove: () => void;
  onRetake: () => void;
  onSend: () => void;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14, scale: 0.85 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.6, y: 8 }}
      transition={{ type: "spring", stiffness: 420, damping: 22 }}
      className="flex shrink-0 items-center gap-3"
    >
      <span className="relative block h-14 w-24 overflow-hidden rounded-xl bg-foreground shadow-sm">
        {f.poster && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={f.poster} alt="" className="size-full object-cover opacity-85" />
        )}
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid size-6 place-items-center rounded-full bg-background/90 text-foreground">
            <Play className="ml-px size-3 fill-current" />
          </span>
        </span>
        <span className="absolute right-1 bottom-1 rounded-full bg-foreground/70 px-1 font-mono text-[9px] text-background">
          {clipTime(f.clip ?? 0)}
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold">👀 Bak şuna hazır</span>
        <span className="block font-mono text-[10px] text-muted-foreground">
          {clipTime(f.clip ?? 0)} · {formatBytes(f.size)}
        </span>
        <span className="mt-1 flex items-center gap-3 text-[11px]">
          <button type="button" onClick={onSend} className="font-semibold text-primary hover:underline">
            Gönder
          </button>
          <button type="button" onClick={onRetake} className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
            <RotateCcw className="size-3" />
            Tekrar çek
          </button>
          <button type="button" onClick={onRemove} className="inline-flex items-center gap-1 text-muted-foreground hover:text-destructive">
            <Trash2 className="size-3" />
            Sil
          </button>
        </span>
      </span>
    </motion.div>
  );
}

/** Hazır yanıt menüsü: tıkla → yazma alanına ekle, ok → hemen gönder; yenisini ekle, istemediğini sil. */
function QuickReplies({ onUse, onSend }: { onUse: (q: string) => void; onSend: (q: string) => void }) {
  const replies = useChat((s) => s.quickReplies);
  const add = useChat((s) => s.addQuickReply);
  const remove = useChat((s) => s.removeQuickReply);
  const [draft, setDraft] = useState("");

  const submit = () => {
    if (!draft.trim()) return;
    add(draft);
    setDraft("");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 4, scale: 0.97 }}
      transition={{ type: "spring", stiffness: 480, damping: 34 }}
      className="absolute right-0 bottom-full z-30 mb-2 flex max-h-[min(60dvh,24rem)] w-[min(20rem,calc(100vw-1.5rem))] origin-bottom-right flex-col overflow-hidden rounded-2xl border border-border bg-popover shadow-soft"
    >
      <p className="shrink-0 px-4 pt-3 pb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Hazır yanıtlar</p>
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5">
        <AnimatePresence initial={false}>
          {replies.map((q) => (
            <motion.div
              key={q}
              layout
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="group/q flex items-center rounded-xl transition-colors hover:bg-muted"
            >
              <button type="button" onClick={() => onUse(q)} className="min-w-0 flex-1 px-3 py-2 text-left text-sm" title="Yazma alanına ekle">
                {q}
              </button>
              <button
                type="button"
                onClick={() => remove(q)}
                aria-label={`"${q}" yanıtını sil`}
                className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground opacity-100 transition hover:bg-destructive/10 hover:text-destructive lg:opacity-0 lg:group-hover/q:opacity-100 lg:focus-visible:opacity-100"
              >
                <Trash2 className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSend(q)}
                aria-label={`"${q}" gönder`}
                className="mr-1 grid size-8 shrink-0 place-items-center rounded-full text-primary transition hover:bg-primary/10"
              >
                <SendHorizontal className="size-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
        {replies.length === 0 && <p className="px-3 py-4 text-center text-xs text-muted-foreground">Henüz hazır yanıt yok. Aşağıdan ekle.</p>}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex shrink-0 items-center gap-1.5 border-t border-border p-2"
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={200}
          placeholder="Yeni hazır yanıt…"
          className="h-9 min-w-0 flex-1 rounded-full border border-border bg-background px-3.5 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/50 focus-visible:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Hazır yanıt ekle"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-background transition-opacity disabled:opacity-30"
        >
          <Plus className="size-4" />
        </button>
      </form>
    </motion.div>
  );
}
