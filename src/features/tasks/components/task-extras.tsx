"use client";

import { AnimatePresence, Reorder, motion, useDragControls } from "motion/react";
import { AtSign, Check, GripVertical, ListChecks, MessageCircle, Paperclip, Pencil, Send, Trash2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Avatar } from "@/components/ui/avatar";
import { FileTypeIcon } from "@/components/ui/file-icon";
import { useNow } from "@/hooks/use-now";
import { formatBytes, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AttachmentKind, TaskCheckItem, TaskComment, TaskFile, User } from "@/server/types";
import { MB, useSettings } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";

/** Olay işleyicide üretilen kısa kimlik (render sırasında değil) */
const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Bölüm başlığı */
function SectionTitle({ icon: Icon, children, right }: { icon: typeof ListChecks; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <Icon className="size-4 text-muted-foreground" />
      <p className="text-sm font-semibold">{children}</p>
      <span className="flex-1" />
      {right}
    </div>
  );
}

/* ───────────────────────── Kontrol listesi ───────────────────────── */

export function Checklist({ items, onChange }: { items: TaskCheckItem[]; onChange: (items: TaskCheckItem[]) => void }) {
  const [draft, setDraft] = useState("");
  const done = items.filter((i) => i.done).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    onChange([...items, { id: uid("c"), text, done: false }]);
    setDraft("");
  };

  return (
    <section>
      <SectionTitle
        icon={ListChecks}
        right={
          items.length > 0 && (
            <span className={cn("font-mono text-xs", done === items.length ? "text-success" : "text-muted-foreground")}>
              {done}/{items.length}
            </span>
          )
        }
      >
        Kontrol listesi
      </SectionTitle>
      {items.length > 0 && (
        <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <motion.div
            className={cn("h-full rounded-full", pct === 100 ? "bg-success" : "bg-primary")}
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
          />
        </div>
      )}
      <Reorder.Group axis="y" values={items} onReorder={onChange} className="space-y-1">
        {items.map((it) => (
          <CheckRow
            key={it.id}
            item={it}
            onToggle={() => onChange(items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))}
            onRename={(text) => onChange(items.map((x) => (x.id === it.id ? { ...x, text } : x)))}
            onRemove={() => onChange(items.filter((x) => x.id !== it.id))}
          />
        ))}
      </Reorder.Group>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="mt-1.5 flex items-center gap-2 rounded-xl border border-dashed border-border px-2.5 transition-colors focus-within:border-primary/50"
      >
        <span className="grid size-5 place-items-center rounded-md border border-dashed border-muted-foreground/40" />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Madde ekle ve Enter'a bas…"
          aria-label="Yeni madde"
          className="h-10 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
        />
        {draft.trim() && (
          <button type="submit" className="rounded-lg px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10">
            Ekle
          </button>
        )}
      </form>
    </section>
  );
}

function CheckRow({
  item,
  onToggle,
  onRename,
  onRemove,
}: {
  item: TaskCheckItem;
  onToggle: () => void;
  onRename: (text: string) => void;
  onRemove: () => void;
}) {
  const controls = useDragControls();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const commit = () => {
    setEditing(false);
    const t = text.trim();
    if (t && t !== item.text) onRename(t);
    else setText(item.text);
  };

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      className="group flex items-center gap-1.5 rounded-xl bg-card px-1 py-1 ring-1 ring-transparent transition-colors hover:bg-muted/50 data-[dragging]:ring-primary/30"
      whileDrag={{ scale: 1.02, boxShadow: "0 12px 30px -12px rgb(0 0 0 / 0.35)" }}
    >
      <button
        type="button"
        aria-label="Sürükleyerek sırala"
        onPointerDown={(e) => controls.start(e)}
        className="grid size-6 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground/50 hover:text-muted-foreground active:cursor-grabbing"
      >
        <GripVertical className="size-3.5" />
      </button>
      <button
        type="button"
        role="checkbox"
        aria-checked={item.done}
        aria-label={item.text}
        onClick={onToggle}
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
          item.done ? "border-success bg-success text-white" : "border-muted-foreground/40 hover:border-primary",
        )}
      >
        <AnimatePresence>
          {item.done && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
              <Check className="size-3.5" strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      {editing ? (
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") {
              setText(item.text);
              setEditing(false);
            }
          }}
          aria-label="Maddeyi düzenle"
          className="h-8 min-w-0 flex-1 rounded-lg bg-muted/60 px-2 text-sm outline-none"
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className={cn(
            "min-w-0 flex-1 truncate px-1 py-1 text-left text-sm transition-colors",
            item.done && "text-muted-foreground line-through decoration-muted-foreground/50",
          )}
          title="Düzenlemek için tıkla"
        >
          {item.text}
        </button>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label="Maddeyi sil"
        className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground opacity-100 transition-opacity hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
      >
        <X className="size-3.5" />
      </button>
    </Reorder.Item>
  );
}

/* ───────────────────────── Dosya ekleri ───────────────────────── */

const kindOf = (f: File): AttachmentKind =>
  f.type.startsWith("image/") ? "IMAGE" : f.type.startsWith("video/") ? "VIDEO" : "FILE";

export function Attachments({
  files,
  uploaderId,
  onChange,
}: {
  files: TaskFile[];
  uploaderId: string;
  onChange: (files: TaskFile[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const toast = useWorkspace((s) => s.toast);

  const take = (list: FileList | null) => {
    if (!list?.length) return;
    const { fileMb, videoMb } = useSettings.getState().storage;
    const ok: TaskFile[] = [];
    for (const f of Array.from(list)) {
      const kind = kindOf(f);
      const limit = (kind === "VIDEO" ? videoMb : fileMb) * MB;
      if (f.size > limit) {
        toast(`“${f.name}” çok büyük · sınır ${kind === "VIDEO" ? videoMb : fileMb} MB`, "info");
        continue;
      }
      ok.push({
        id: uid("f"),
        name: f.name,
        size: f.size,
        kind,
        uploaderId,
        createdAt: new Date().toISOString(),
        url: kind === "FILE" ? undefined : URL.createObjectURL(f),
      });
    }
    if (ok.length) {
      onChange([...files, ...ok]);
      toast(ok.length === 1 ? `“${ok[0].name}” eklendi` : `${ok.length} dosya eklendi`);
    }
  };

  const remove = (f: TaskFile) => {
    if (f.url) URL.revokeObjectURL(f.url);
    onChange(files.filter((x) => x.id !== f.id));
  };

  return (
    <section>
      <SectionTitle
        icon={Paperclip}
        right={files.length > 0 && <span className="font-mono text-xs text-muted-foreground">{files.length}</span>}
      >
        Ekler
      </SectionTitle>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        data-task-files
        onChange={(e) => {
          take(e.target.files);
          e.target.value = "";
        }}
      />
      {files.length > 0 && (
        <ul className="mb-2 grid gap-2 sm:grid-cols-2">
          <AnimatePresence initial={false}>
            {files.map((f) => (
              <motion.li
                key={f.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="group flex items-center gap-3 rounded-xl border border-border bg-card p-2 pr-1.5"
              >
                {f.kind === "IMAGE" && f.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- oturum içi blob önizlemesi
                  <img src={f.url} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
                ) : (
                  <FileTypeIcon name={f.name} kind={f.kind} size="sm" className="ml-0.5" />
                )}
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-sm font-medium" title={f.name}>
                    {f.name}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">{formatBytes(f.size)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => remove(f)}
                  aria-label={`${f.name} kaldır`}
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files);
        }}
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-xl border border-dashed px-3 py-3.5 text-sm transition-colors",
          over ? "border-primary bg-primary/8 text-primary" : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
        )}
      >
        <Upload className="size-4" />
        {over ? "Bırak, ekleyelim" : "Dosya sürükle ya da seç"}
      </button>
    </section>
  );
}

/* ───────────────────────── Yorumlar ───────────────────────── */

type Person = Pick<User, "id" | "name">;
const first = (n: string) => n.split(" ")[0];

/** Metindeki @Ad etiketlerini vurgular */
function RichText({ text, people }: { text: string; people: Person[] }) {
  const parts = text.split(/(@[\p{L}]+)/u);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("@") && people.some((u) => first(u.name) === p.slice(1)) ? (
          <span key={i} className="rounded-md bg-primary/12 px-1 font-medium text-primary">
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export function Comments({
  comments,
  people,
  viewerId,
  now: serverNow,
  onChange,
}: {
  comments: TaskComment[];
  people: Person[];
  viewerId: string;
  now: string;
  onChange: (c: TaskComment[]) => void;
}) {
  const now = useNow(serverNow);
  const toast = useWorkspace((s) => s.toast);
  const [text, setText] = useState("");
  const [query, setQuery] = useState<string | null>(null);
  const [hi, setHi] = useState(0);
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const userOf = (id: string) => people.find((p) => p.id === id);
  const others = people.filter((p) => p.id !== viewerId);
  const matches = query === null ? [] : others.filter((p) => first(p.name).toLocaleLowerCase("tr").startsWith(query.toLocaleLowerCase("tr"))).slice(0, 6);

  /** İmlecin solundaki "@kelime" → öneri listesi */
  const detect = (value: string, caret: number) => {
    const m = value.slice(0, caret).match(/(?:^|\s)@([\p{L}]*)$/u);
    setQuery(m ? m[1] : null);
    setHi(0);
  };

  const mention = (p: Person) => {
    const el = area.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(/@([\p{L}]*)$/u, `@${first(p.name)} `);
    const next = before + text.slice(caret);
    // İmleç, sonraki tuş vuruşundan önce yerine otursun diye senkron işle
    flushSync(() => {
      setText(next);
      setQuery(null);
    });
    el?.focus();
    el?.setSelectionRange(before.length, before.length);
  };

  const mentionsIn = (t: string) => others.filter((p) => new RegExp(`@${first(p.name)}(?![\\p{L}])`, "u").test(t)).map((p) => p.id);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    const mentions = mentionsIn(t);
    onChange([...comments, { id: uid("m"), authorId: viewerId, text: t, mentions, createdAt: new Date().toISOString() }]);
    setText("");
    setQuery(null);
    if (mentions.length) toast(`${mentions.map((id) => first(userOf(id)?.name ?? "")).join(", ")} bildirim aldı`, "info");
  };

  return (
    <section>
      <SectionTitle
        icon={MessageCircle}
        right={comments.length > 0 && <span className="font-mono text-xs text-muted-foreground">{comments.length}</span>}
      >
        Yorumlar
      </SectionTitle>

      {comments.length === 0 && <p className="mb-3 text-sm text-muted-foreground">Henüz yorum yok. İlk notu sen bırak.</p>}
      <ul className="mb-3 space-y-3">
        <AnimatePresence initial={false}>
          {comments.map((c) => {
            const author = userOf(c.authorId);
            const mine = c.authorId === viewerId;
            return (
              <motion.li
                key={c.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className="group flex gap-2.5"
              >
                <Avatar name={author?.name ?? "?"} size="sm" className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-medium">{author?.name ?? "Bilinmeyen"}</span>
                    <span className="text-[11px] text-muted-foreground" suppressHydrationWarning>
                      {relativeTime(c.createdAt, now)}
                      {c.editedAt && " · düzenlendi"}
                    </span>
                    {mine && editId !== c.id && (
                      <span className="ml-auto flex gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => {
                            setEditId(c.id);
                            setEditText(c.text);
                          }}
                          aria-label="Yorumu düzenle"
                          className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onChange(comments.filter((x) => x.id !== c.id))}
                          aria-label="Yorumu sil"
                          className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </span>
                    )}
                  </div>
                  {editId === c.id ? (
                    <div className="mt-1">
                      <textarea
                        autoFocus
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        rows={2}
                        aria-label="Yorumu düzenle"
                        className="w-full resize-none rounded-xl border border-primary/50 bg-card px-3 py-2 text-sm outline-none"
                      />
                      <div className="mt-1 flex justify-end gap-1">
                        <button type="button" onClick={() => setEditId(null)} className="rounded-lg px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted">
                          Vazgeç
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const t = editText.trim();
                            if (t) onChange(comments.map((x) => (x.id === c.id ? { ...x, text: t, mentions: mentionsIn(t), editedAt: new Date().toISOString() } : x)));
                            setEditId(null);
                          }}
                          className="rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
                        >
                          Kaydet
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-0.5 rounded-2xl rounded-tl-md bg-muted/60 px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap">
                      <RichText text={c.text} people={people} />
                    </p>
                  )}
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      {/* Yazma alanı + @bahsetme önerileri */}
      <div className="relative">
        <AnimatePresence>
          {matches.length > 0 && (
            <motion.ul
              role="listbox"
              aria-label="Kişi öner"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              className="shadow-soft absolute bottom-[calc(100%+0.375rem)] left-0 z-10 w-60 overflow-hidden rounded-xl border border-border bg-popover p-1"
            >
              {matches.map((p, i) => (
                <li key={p.id} role="option" aria-selected={hi === i}>
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => mention(p)}
                    onPointerMove={() => setHi(i)}
                    className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm", hi === i && "bg-muted")}
                  >
                    <Avatar name={p.name} size="xs" />
                    {p.name}
                  </button>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
        <div className="flex items-end gap-2 rounded-2xl border border-input bg-card/70 p-1.5 pl-3 transition-colors focus-within:border-primary/50">
          <textarea
            ref={area}
            value={text}
            rows={1}
            onChange={(e) => {
              setText(e.target.value);
              detect(e.target.value, e.target.selectionStart);
            }}
            onKeyDown={(e) => {
              if (matches.length) {
                if (e.key === "ArrowDown") return (e.preventDefault(), setHi((h) => (h + 1) % matches.length));
                if (e.key === "ArrowUp") return (e.preventDefault(), setHi((h) => (h - 1 + matches.length) % matches.length));
                if (e.key === "Enter" || e.key === "Tab") return (e.preventDefault(), mention(matches[hi]));
                if (e.key === "Escape") return setQuery(null);
              }
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Yorum yaz… @ ile birini an"
            aria-label="Yorum yaz"
            className="max-h-32 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground/70 [field-sizing:content]"
          />
          <button
            type="button"
            onClick={() => {
              const el = area.current;
              const caret = el?.selectionStart ?? text.length;
              const pre = text.slice(0, caret);
              const ins = pre && !/\s$/.test(pre) ? " @" : "@";
              const next = pre + ins + text.slice(caret);
              flushSync(() => {
                setText(next);
                setQuery("");
              });
              el?.focus();
              el?.setSelectionRange(pre.length + ins.length, pre.length + ins.length);
            }}
            aria-label="Birini an"
            className="grid size-8 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <AtSign className="size-4" />
          </button>
          <button
            type="button"
            onClick={send}
            disabled={!text.trim()}
            aria-label="Gönder"
            className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
          >
            <Send className="size-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
