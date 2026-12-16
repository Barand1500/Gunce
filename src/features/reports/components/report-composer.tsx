"use client";

import { AnimatePresence, motion } from "motion/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Check, ImagePlus, Paperclip, PencilLine, Plus, Send, Video, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { ColorDot } from "@/components/ui/badge";
import { Sheet } from "@/components/ui/sheet";
import { useChat } from "@/features/chat/store";
import { useReportPrefill } from "@/features/desk/bridge";
import { formatBytes } from "@/lib/format";
import { cn, TIME_ZONE } from "@/lib/utils";
import type { Attachment } from "@/server/types";
import { limitMb, useSettings } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { useViewOnly } from "@/components/shell/view-as";
import { useDraftPrefs } from "../draft-prefs";
import { useReportDraft } from "../use-report-draft";
import { AttachmentPreview } from "./attachment-preview";
import { DraftSuggestion } from "./composer/draft-suggestion";
import { PaperPlaneFlight } from "./composer/paper-plane";

/** Defter satır yüksekliği (px): yazı ve çizgiler aynı ritimde */
const LINE = 28;

function kindOf(f: File): Attachment["kind"] {
  if (f.type.startsWith("image/")) return "IMAGE";
  if (f.type.startsWith("video/")) return "VIDEO";
  return "FILE";
}

/** Katlanma: sayfa önce baklavaya, sonra ince bir üçgene döner ve kaybolur */
const FOLD = {
  clipPath: [
    "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
    "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
    "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
    "polygon(18% 40%, 100% 50%, 18% 60%, 0% 50%)",
  ],
  scale: [1, 0.97, 0.62, 0.22],
  rotate: [0, -1.5, 5, -10],
  opacity: [1, 1, 1, 0],
};
const IDLE = { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)", scale: 1, rotate: 0, opacity: 1 };

const iconBtn =
  "grid size-10 place-items-center rounded-full text-paper-ink/60 transition-colors hover:bg-paper-line/60 hover:text-paper-ink";

export function ReportComposer() {
  const { viewer, projects, now } = useShell();
  const open = useWorkspace((s) => s.composerOpen);
  const setOpen = useWorkspace((s) => s.setComposer);
  const addReport = useWorkspace((s) => s.addReport);
  const toast = useWorkspace((s) => s.toast);
  // Ek sınırları Ayarlar › Depolama'dan
  const storage = useSettings((s) => s.storage);
  const reduce = useReducedMotion();

  const [text, setText] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const [folding, setFolding] = useState(false);
  const [flight, setFlight] = useState<{ x: number; y: number } | null>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Masam › "Rapora ekle": gelen not metni taslağın sonuna eklenir
  useEffect(
    () =>
      useReportPrefill.subscribe((s) => {
        if (!s.text) return;
        const add = s.text;
        setText((cur) => (cur.trim() ? `${cur.trim()}\n${add}` : add));
        s.clear();
      }),
    [],
  );

  // ── "Raporu Günce yazsın": bugünün gerçek olaylarından kurşun kalem taslak ──
  const viewOnly = useViewOnly();
  const { draft, userId, today } = useReportDraft();
  const pref = useDraftPrefs((s) => s.byUser[userId]);
  const setDraftOff = useDraftPrefs((s) => s.setOff);
  const dismissDraft = useDraftPrefs((s) => s.dismiss);
  /** Alttaki düğmeyle istendi (tercih kapalı olsa da çıkar) */
  const [draftAsked, setDraftAsked] = useState(false);
  /** Bu açılışta kapatıldı / kullanıldı */
  const [draftClosed, setDraftClosed] = useState(false);

  // Taslağın kaynakları ve tercih tarayıcıdan yüklensin (sohbet yalnızca Sohbet sayfasında yükleniyor)
  useEffect(() => {
    if (!open) return;
    void useDraftPrefs.persist.rehydrate();
    if (!useChat.persist.hasHydrated()) void useChat.persist.rehydrate();
  }, [open]);

  const autoDraft = !viewOnly.on && !pref?.off && pref?.dismissed !== today;
  const showDraft = draft.lines.length > 0 && (draftAsked || (autoDraft && !draftClosed && !text.trim()));

  const applyDraft = (body: string, ids: string[]) => {
    setText((cur) => (cur.trim() ? `${cur.trim()}\n\n${body}` : body));
    setPicked((cur) => [...new Set([...cur, ...ids.filter((id) => projects.some((p) => p.id === id))])]);
    setDraftAsked(false);
    setDraftClosed(true);
  };
  const closeDraft = () => {
    setDraftAsked(false);
    setDraftClosed(true);
    // "Kendim yazacağım": bugün bir daha kendiliğinden çıkmaz (bakış modunda tercih yazılmaz)
    if (!viewOnly.on) dismissDraft(userId, today);
  };
  const rememberDraft = (on: boolean) => {
    setDraftOff(userId, !on);
    if (!on) {
      setDraftAsked(false);
      setDraftClosed(true);
      toast("Taslak artık kendiliğinden çıkmayacak. İstersen alttaki kalemle açarsın.", "info");
    } else toast("Taslak her gün önerilecek", "success");
  };
  const toggleDraft = () => {
    if (showDraft) {
      setDraftAsked(false);
      setDraftClosed(true);
      return;
    }
    if (!draft.lines.length) {
      toast("Bugün Günce'de henüz bir iz yok; taslak çıkacak bir şey olmadı", "info");
      return;
    }
    setDraftAsked(true);
  };
  /** Defter kapanınca taslak durumu sıfırlanır: bir sonraki açılışta yeniden değerlendirilir */
  const closeSheet = () => {
    setDraftAsked(false);
    setDraftClosed(false);
    setOpen(false);
  };

  const addFiles = (list: FileList | File[]) => {
    const next: Attachment[] = [];
    for (const f of Array.from(list)) {
      const kind = kindOf(f);
      const max = limitMb(storage, kind);
      if (f.size > max * 1024 * 1024) {
        toast(`${f.name} çok büyük: en fazla ${max} MB`, "info");
        continue;
      }
      next.push({
        id: crypto.randomUUID(),
        kind,
        name: f.name || "ekran-goruntusu.png",
        size: f.size,
        url: URL.createObjectURL(f),
      });
    }
    setFiles((cur) => [...cur, ...next]);
  };

  const reset = () => {
    setText("");
    setPicked([]);
    setFiles([]);
  };

  /** Raporu kaydeder (animasyondan bağımsız) */
  const commit = () => {
    addReport({
      id: crypto.randomUUID(),
      userId: viewer.id,
      createdAt: new Date().toISOString(),
      content: text.trim(),
      projectIds: picked,
      status: "SUBMITTED",
      attachments: files,
      comments: [],
      reactions: 0,
    });
    reset();
  };

  const submit = () => {
    if (!text.trim() || folding) return;
    // Bakış modunda rapor gönderilmez (defter açık kalır, yazı kaybolmaz)
    if (viewOnly.guard()) return;
    if (reduce) {
      commit();
      closeSheet();
      toast("Raporun yola çıktı ✈️");
      return;
    }
    const r = paperRef.current?.getBoundingClientRect();
    startRef.current = r
      ? { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    setFolding(true);
  };

  /** Katlanma bitti (ya da atlandı): kaydet, sayfayı kapat, uçağı kaldır */
  const finishFold = () => {
    if (!folding) return;
    setFolding(false);
    commit();
    closeSheet();
    setFlight(startRef.current);
  };

  const finishFlight = useCallback(() => {
    setFlight(null);
    toast("Raporun yola çıktı ✈️");
  }, [toast]);

  // Taslak açıkken defterin boş satırları kısalır (sayfa uzamasın)
  const minRows = showDraft ? 3 : 7;

  // Yazı alanı içeriğe göre uzar (taslaktan ya da Masam'dan gelen metin dahil)
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, LINE * minRows), LINE * 14)}px`;
  }, [text, minRows, open]);

  const date = new Date(now);
  const weekday = date.toLocaleDateString("tr-TR", { weekday: "long", timeZone: TIME_ZONE });
  const dayMonth = date.toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: TIME_ZONE });

  return (
    <>
      <Sheet
        open={open}
        onClose={() => (folding ? finishFold() : closeSheet())}
        className="h-[92dvh] overflow-visible border-0 bg-transparent shadow-none! lg:h-auto lg:max-w-2xl"
      >
        <motion.div
          ref={paperRef}
          initial={false}
          animate={folding ? FOLD : IDLE}
          transition={folding ? { duration: 0.55, times: [0, 0.22, 0.62, 1], ease: "easeInOut" } : { duration: 0 }}
          onAnimationComplete={() => folding && finishFold()}
          onClick={() => folding && finishFold()}
          className="relative flex min-h-full flex-col drop-shadow-[0_18px_30px_rgb(var(--shadow-color)/0.28)] lg:min-h-0"
        >
          <div
            className={cn(
              "relative flex flex-1 flex-col overflow-hidden rounded-t-[1.75rem] border border-paper-edge bg-paper text-paper-ink lg:rounded-[1.25rem]",
              // sağ alt köşe kıvrık: köşe kesilir, üstüne kıvrık bir kulak oturur
              "lg:[clip-path:polygon(0_0,100%_0,100%_calc(100%-28px),calc(100%-28px)_100%,0_100%)]",
            )}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
          >
            {/* Kenar çizgisi (çift kırmızı) */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-8 w-px bg-paper-margin lg:left-[3.25rem]"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-[2.2rem] w-px bg-paper-margin/50 lg:left-[3.45rem]"
            />
            {/* Delikler (masaüstü) */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-12 left-4 hidden flex-col justify-around lg:flex"
            >
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="size-3.5 rounded-full bg-foreground/15 shadow-[inset_0_1.5px_2px_rgb(0_0_0/0.25)]"
                />
              ))}
            </span>

            <motion.div
              animate={{ opacity: folding ? 0 : 1 }}
              transition={{ duration: 0.18 }}
              className="relative flex flex-1 flex-col pt-5 pr-5 pb-5 pl-12 lg:pt-7 lg:pr-8 lg:pl-[4.5rem]"
            >
              {/* Başlık: soru + tarih */}
              <div className="flex items-start gap-3">
                <h2 className="min-w-0 flex-1 font-serif text-[1.85rem] leading-[1.05] italic lg:text-[2.1rem]">
                  Bugün ne yaptın?
                </h2>
                <div className="shrink-0 pt-1 text-right leading-tight">
                  <p className="text-[10px] font-medium tracking-[0.18em] text-paper-ink/50 uppercase">{weekday}</p>
                  <p className="font-serif text-lg text-paper-ink/80 italic">{dayMonth}</p>
                </div>
                <button
                  onClick={closeSheet}
                  aria-label="Kapat"
                  className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-paper-ink/50 transition-colors hover:bg-paper-line/60 hover:text-paper-ink"
                >
                  <X className="size-[18px]" />
                </button>
              </div>

              {/* Günce'nin kurşun kalem taslağı (isteğe bağlı) */}
              <AnimatePresence initial={false}>
                {showDraft && (
                  <DraftSuggestion
                    key={today}
                    draft={draft}
                    remember={viewOnly.on ? null : !pref?.off}
                    onUse={applyDraft}
                    onDismiss={closeDraft}
                    onRemember={rememberDraft}
                  />
                )}
              </AnimatePresence>

              {/* Yazı alanı: çizgilerin üstüne yazılır */}
              <textarea
                autoFocus
                value={text}
                ref={textRef}
                onChange={(e) => setText(e.target.value)}
                onPaste={(e) => {
                  if (e.clipboardData.files.length) {
                    e.preventDefault();
                    addFiles(e.clipboardData.files);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
                }}
                placeholder={showDraft ? "Ya da kendin yaz…" : "Neler yaptın, nerede kaldın? Yazmaya başla…"}
                aria-label="Bugünkü rapor"
                rows={minRows}
                className="mt-4 w-full flex-1 resize-none bg-transparent text-[15.5px] text-paper-ink outline-none placeholder:text-paper-ink/35 lg:flex-none"
                style={{
                  lineHeight: `${LINE}px`,
                  minHeight: LINE * minRows,
                  backgroundImage: `linear-gradient(to bottom, transparent ${LINE - 1}px, var(--paper-line) ${LINE - 1}px)`,
                  backgroundSize: `100% ${LINE}px`,
                  backgroundPosition: "0 -5px",
                  backgroundAttachment: "local",
                }}
              />

              {/* Ekler: polaroidler */}
              <AnimatePresence>
                {files.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="flex gap-4 overflow-x-auto px-1 pt-5 pb-3">
                      <AnimatePresence>
                        {files.map((f, i) => (
                          <motion.div
                            key={f.id}
                            layout
                            initial={{ opacity: 0, scale: 0.7, rotate: 0, y: -10 }}
                            animate={{ opacity: 1, scale: 1, rotate: i % 2 ? 2.5 : -3, y: 0 }}
                            exit={{ opacity: 0, scale: 0.7 }}
                            whileHover={{ rotate: 0, y: -2 }}
                            className="group relative w-28 shrink-0 border border-paper-edge bg-paper p-1.5 pb-6 shadow-[0_6px_14px_-6px_rgb(var(--shadow-color)/0.35)]"
                          >
                            <Paperclip className="absolute -top-2.5 left-3 z-10 size-5 -rotate-12 text-paper-ink/45" />
                            <div className="relative h-20 overflow-hidden bg-paper-line/40">
                              <AttachmentPreview a={f} />
                              {f.kind === "VIDEO" && (
                                <Video className="absolute top-1.5 left-1.5 size-3.5 text-white drop-shadow" />
                              )}
                            </div>
                            <p className="absolute inset-x-1.5 bottom-1 truncate font-serif text-[11px] text-paper-ink/70 italic">
                              {f.name} · {formatBytes(f.size)}
                            </p>
                            <button
                              onClick={() => setFiles((cur) => cur.filter((x) => x.id !== f.id))}
                              aria-label="Kaldır"
                              className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border border-paper-edge bg-paper text-paper-ink/70 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 hover:text-destructive [@media(hover:none)]:opacity-100"
                            >
                              <X className="size-3.5" />
                            </button>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Projeler: etiket çıkartmaları */}
              <div className="mt-4 border-t border-dashed border-paper-edge pt-4">
                <p className="mb-2.5 font-serif text-[15px] text-paper-ink/55 italic">Hangi projelerde çalıştın?</p>
                <div className="flex flex-wrap gap-2">
                  {projects.map((p, i) => {
                    const on = picked.includes(p.id);
                    return (
                      <motion.button
                        key={p.id}
                        whileTap={{ scale: 0.92 }}
                        animate={{ rotate: on ? (i % 2 ? 1.5 : -1.5) : 0 }}
                        onClick={() => setPicked((cur) => (on ? cur.filter((x) => x !== p.id) : [...cur, p.id]))}
                        className={cn(
                          "flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
                          on
                            ? "bg-paper-line text-paper-ink shadow-[0_2px_0_rgb(var(--shadow-color)/0.12)]"
                            : "border border-dashed border-paper-edge text-paper-ink/60 hover:border-paper-ink/30 hover:text-paper-ink",
                        )}
                      >
                        {on ? <Check className="size-3.5" /> : <Plus className="size-3.5 opacity-60" />}
                        <ColorDot color={p.color} />
                        {p.name}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* İmza */}
              <div className="mt-6 flex justify-end">
                <div className="text-right">
                  <p className="font-serif text-xl leading-none text-paper-ink/80 italic">{viewer.name}</p>
                  <svg viewBox="0 0 120 10" className="mt-1 ml-auto h-2.5 w-28 text-paper-margin" aria-hidden>
                    <path
                      d="M2 6 C 18 1, 30 9, 46 5 S 74 2, 88 6 S 108 8, 118 3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>

              {/* Alt bar */}
              <div className="mt-4 flex items-center gap-1">
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  hidden
                  accept="image/*,video/*,.pdf,.zip,.doc,.docx,.xls,.xlsx"
                  onChange={(e) => e.target.files && addFiles(e.target.files)}
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  aria-label="Görsel ekle"
                  title="Görsel ekle"
                  className={iconBtn}
                >
                  <ImagePlus className="size-5" />
                </button>
                <button
                  onClick={() => fileRef.current?.click()}
                  aria-label="Dosya ekle"
                  title="Dosya iliştir"
                  className={iconBtn}
                >
                  <Paperclip className="size-5" />
                </button>
                <button
                  onClick={toggleDraft}
                  aria-pressed={showDraft}
                  title="Bugün Günce'de olanlardan bir taslak"
                  className={cn(
                    "ml-1 flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-primary decoration-primary/40 underline-offset-4 transition-colors hover:bg-primary/10 hover:underline",
                    showDraft && "bg-primary/10",
                  )}
                >
                  <PencilLine className="size-4" />
                  <span className="hidden sm:inline">{"Günce'nin taslağı"}</span>
                  <span className="sm:hidden">Taslak</span>
                </button>
                <div className="flex-1" />
                <kbd className="mr-2 hidden rounded border border-paper-edge px-1.5 py-0.5 font-mono text-[10px] text-paper-ink/45 lg:inline">
                  Ctrl ↵
                </kbd>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={submit}
                  disabled={!text.trim() || folding}
                  className="group flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_8px_18px_-8px_var(--primary)] transition-opacity disabled:opacity-40 disabled:shadow-none"
                >
                  <Send className="size-4 transition-transform group-enabled:group-hover:translate-x-0.5 group-enabled:group-hover:-translate-y-0.5 group-enabled:group-hover:-rotate-12" />
                  Gönder
                </motion.button>
              </div>
            </motion.div>

            {dragging && (
              <div className="pointer-events-none absolute inset-3 grid place-items-center rounded-2xl border-2 border-dashed border-primary/60 bg-paper/85 backdrop-blur-sm">
                <p className="font-serif text-lg text-primary italic">Bırak, deftere iliştirelim 📎</p>
              </div>
            )}
          </div>
          {/* Kıvrık köşe (masaüstü) */}
          <span
            aria-hidden
            className="pointer-events-none absolute right-0 bottom-0 hidden size-7 rounded-tl-md bg-paper-edge shadow-[-3px_-3px_6px_-2px_rgb(var(--shadow-color)/0.25)] [clip-path:polygon(0_0,100%_0,0_100%)] lg:block"
          />
        </motion.div>
      </Sheet>

      {flight && <PaperPlaneFlight from={flight} onDone={finishFlight} />}
    </>
  );
}
