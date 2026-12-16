"use client";

import { AnimatePresence, motion } from "motion/react";
import { Copy, MessageSquareShare, Plus, Rocket, Sparkles, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ColorDot, projectVars } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Floating } from "@/components/ui/floating";
import { useThreads } from "@/features/chat/model";
import { useChat } from "@/features/chat/store";
import { useNow } from "@/hooks/use-now";
import { formatDate, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BoardData, ChatData } from "@/server/repo";
import type { Project } from "@/server/types";
import { useSettings } from "@/stores/settings";
import { useMergedProjects, useMergedTasks, useMergedUsers, useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { isInternal, latestOf, newId, nowIso, pendingFor, renderText, type Release, type ReleaseTone } from "../model";
import { useAllReleases, useReleases } from "../store";
import { ReleaseBody, ReleaseIntro, ToneSwitch } from "./release-body";
import { ReleaseDialog } from "./release-dialog";
import { GuniEmpty } from "@/features/guni/empty";

export type ReleasesData = BoardData & { chat: ChatData };

const same = <T,>(x: T) => x;

export function ReleasesView({ data }: { data: ReleasesData }) {
  const now = useNow(data.now, 60_000);
  const toast = useWorkspace((s) => s.toast);
  const tasks = useMergedTasks(data.tasks);
  const projects = useMergedProjects<Project>(data.projects, same);
  const users = useMergedUsers(data.users, same);
  const releases = useAllReleases(data.now);
  const add = useReleases((s) => s.add);
  const remove = useReleases((s) => s.remove);
  const restore = useReleases((s) => s.restore);
  const viewer = data.chat.viewer;

  const nameOf = (id: string) =>
    users.find((u) => u.id === id)?.name ?? data.users.find((u) => u.id === id)?.name ?? "—";
  const projectOf = (id: string) => projects.find((p) => p.id === id);

  const [filter, setFilter] = useState<string>("all");
  const [dialog, setDialog] = useState<{ n: number; open: boolean; projectId?: string }>({ n: 0, open: false });
  const openDialog = (projectId?: string) => setDialog((d) => ({ n: d.n + 1, open: true, projectId }));

  /** Not bekleyen projeler: son sürümden beri biten (iç iş olmayan) görevler */
  const ready = useMemo(
    () =>
      projects
        .map((p) => ({ project: p, count: pendingFor(p.id, tasks, releases).filter((t) => !isInternal(t)).length }))
        .filter((x) => x.count > 0),
    [projects, tasks, releases],
  );

  const withNotes = projects.filter((p) => releases.some((r) => r.projectId === p.id));
  const shown = filter === "all" ? releases : releases.filter((r) => r.projectId === filter);
  const sections = withNotes
    .filter((p) => filter === "all" || p.id === filter)
    .map((p) => ({ project: p, items: shown.filter((r) => r.projectId === p.id) }))
    .filter((s) => s.items.length)
    // En yeni notu olan proje üstte
    .sort((a, b) => Date.parse(b.items[0].createdAt) - Date.parse(a.items[0].createdAt));

  const save = (r: Release) => {
    const p = projectOf(r.projectId);
    add(r, p?.name ?? "Proje");
    setDialog((d) => ({ ...d, open: false }));
    setFilter("all");
    toast(`${p?.name ?? "Proje"} v${r.version} notu hazır 🚀`);
  };

  const del = (r: Release) => {
    const name = projectOf(r.projectId)?.name ?? "Proje";
    remove(r, name);
    toast(`v${r.version} notu silindi`, "info", { label: "Geri al", run: () => restore(r, name) });
  };

  return (
    <div className="space-y-6">
      {/* Üst satır: hazır işler + yeni not */}
      <Card className="relative overflow-hidden p-4 sm:p-5">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-primary/10 blur-2xl"
        />
        <div className="relative flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
            <Sparkles className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
              <div className="min-w-0">
                <p className="font-display text-[1.05rem] font-semibold tracking-tight">
                  {ready.length
                    ? `${ready.reduce((n, x) => n + x.count, 0)} biten iş not bekliyor`
                    : "Her şey notlandı"}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {ready.length
                    ? "Bir projeye dokun, biten işler hazır gelsin. Müşteriye göndermek tek tık."
                    : "Görevler “Bitti” olunca burada belirir."}
                </p>
              </div>
              <Button size="sm" className="max-sm:w-full" onClick={() => openDialog()}>
                <Rocket />
                Yeni sürüm notu
              </Button>
            </div>
            {ready.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {ready.map(({ project: p, count }) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openDialog(p.id)}
                    style={projectVars(p)}
                    className="group flex items-center gap-2 rounded-full border border-border bg-card py-1.5 pr-2 pl-3 text-sm transition-[border-color,transform] hover:-translate-y-0.5 hover:border-(--pc)"
                  >
                    <ColorDot color={p.color} custom={p.customColor} />
                    <span className="font-medium">{p.name}</span>
                    <span className="rounded-full bg-muted px-1.5 text-xs text-muted-foreground tabular-nums">
                      {count}
                    </span>
                    <span className="grid size-6 place-items-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Plus className="size-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Proje süzgeci */}
      {withNotes.length > 1 && (
        <div className="-mx-4 flex scrollbar-none gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
          <FilterChip on={filter === "all"} onClick={() => setFilter("all")} label="Tümü" count={releases.length} />
          {withNotes.map((p) => (
            <FilterChip
              key={p.id}
              on={filter === p.id}
              onClick={() => setFilter(p.id)}
              label={p.name}
              count={releases.filter((r) => r.projectId === p.id).length}
              dot={<ColorDot color={p.color} custom={p.customColor} />}
            />
          ))}
        </div>
      )}

      {sections.length === 0 ? (
        <Card className="grid place-items-center px-6">
          <GuniEmpty
            mood="think"
            title="Henüz sürüm notu yok"
            text="İlk notu yaz; biten görevler kendiliğinden listelenir, sen yalnızca seçersin."
          />
        </Card>
      ) : (
        <div className="space-y-8">
          {sections.map(({ project: p, items }) => {
            const latest = latestOf(p.id, releases)?.id;
            return (
              <section key={p.id} style={projectVars(p)}>
                <h2 className="mb-3 flex items-center gap-2 font-display text-[1.05rem] font-semibold tracking-tight">
                  <ColorDot color={p.color} custom={p.customColor} className="size-2.5" />
                  <Link href={`/projeler/${p.id}`} className="hover:underline">
                    {p.name}
                  </Link>
                  <span className="text-sm font-normal text-muted-foreground">· {items.length} sürüm</span>
                </h2>
                <div className="grid gap-4 lg:grid-cols-2">
                  <AnimatePresence initial={false}>
                    {items.map((r) => (
                      <ReleaseCard
                        key={r.id}
                        release={r}
                        project={p}
                        latest={r.id === latest}
                        now={now}
                        nameOf={nameOf}
                        chat={data.chat}
                        viewerId={viewer.id}
                        onDelete={() => del(r)}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              </section>
            );
          })}
        </div>
      )}

      <ReleaseDialog
        key={dialog.n}
        open={dialog.open}
        onClose={() => setDialog((d) => ({ ...d, open: false }))}
        projects={projects.filter((p) => p.status !== "DONE" || releases.some((r) => r.projectId === p.id))}
        tasks={tasks}
        releases={releases}
        initialProjectId={dialog.projectId}
        authorId={viewer.id}
        nameOf={nameOf}
        onSave={save}
      />
    </div>
  );
}

function FilterChip({
  on,
  onClick,
  label,
  count,
  dot,
}: {
  on: boolean;
  onClick: () => void;
  label: string;
  count: number;
  dot?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
        on
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {dot}
      {label}
      <span className={cn("text-xs tabular-nums", on ? "opacity-70" : "opacity-60")}>{count}</span>
    </button>
  );
}

function ReleaseCard({
  release: r,
  project,
  latest,
  now,
  nameOf,
  chat,
  viewerId,
  onDelete,
}: {
  release: Release;
  project: Project;
  latest: boolean;
  now: string;
  nameOf: (id: string) => string;
  chat: ChatData;
  viewerId: string;
  onDelete: () => void;
}) {
  const [tone, setTone] = useState<ReleaseTone>(r.tone);
  const toast = useWorkspace((s) => s.toast);
  const company = useSettings((s) => s.company.name).trim();

  const copy = async () => {
    const text = renderText(r, project, tone, nameOf, company);
    try {
      await navigator.clipboard.writeText(text);
      toast(tone === "customer" ? "Müşteri notu kopyalandı" : "Teknik not kopyalandı");
    } catch {
      toast("Kopyalanamadı — tarayıcı izin vermedi", "info");
    }
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.18 } }}
      transition={{ duration: 0.3, ease: ease.out }}
      className="shadow-soft relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card"
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-(--pc)" />
      <header className="flex items-start gap-3 px-5 pt-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-2xl font-semibold tracking-tight">v{r.version}</span>
            {latest && (
              <span className="rounded-full bg-success/12 px-2 py-0.5 text-[0.7rem] font-medium text-success">
                En yeni
              </span>
            )}
          </div>
          {r.title && <p className="mt-0.5 text-sm font-medium text-foreground/90">{r.title}</p>}
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Avatar name={nameOf(r.authorId)} size="xs" />
            <span className="truncate">{nameOf(r.authorId)}</span>
            <span aria-hidden>·</span>
            <time
              dateTime={r.createdAt}
              title={formatDate(r.createdAt, { day: "numeric", month: "long", year: "numeric" })}
            >
              {relativeTime(r.createdAt, now)}
            </time>
          </p>
        </div>
        <ToneSwitch value={tone} onChange={setTone} size="sm" />
      </header>

      <ReleaseIntro text={r.intro} className="mx-5 mt-3" />
      <ReleaseBody items={r.items} tone={tone} nameOf={nameOf} className="flex-1 px-5 pt-4 pb-4" />

      <footer className="flex items-center gap-1 border-t border-border px-3 py-2">
        <Button variant="ghost" size="sm" onClick={copy}>
          <Copy />
          Kopyala
        </Button>
        <SendToChat release={r} project={project} tone={tone} nameOf={nameOf} chat={chat} viewerId={viewerId} />
        <button
          type="button"
          onClick={onDelete}
          aria-label={`v${r.version} notunu sil`}
          title="Sil"
          className="ml-auto grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </button>
      </footer>
    </motion.article>
  );
}

/** Notu bir konuşmaya mesaj olarak gönderir */
function SendToChat({
  release: r,
  project,
  tone,
  nameOf,
  chat,
  viewerId,
}: {
  release: Release;
  project: Project;
  tone: ReleaseTone;
  nameOf: (id: string) => string;
  chat: ChatData;
  viewerId: string;
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const send = useChat((s) => s.send);
  const shared = useReleases((s) => s.shared);
  const toast = useWorkspace((s) => s.toast);
  const company = useSettings((s) => s.company.name).trim();
  const threads = useThreads(chat);
  const router = useRouter();

  // Sohbette açılan gruplar da listede olsun
  useEffect(() => {
    if (open) void useChat.persist.rehydrate();
  }, [open]);

  const go = (threadId: string, title: string) => {
    send({
      id: newId("rel-msg"),
      threadId,
      authorId: viewerId,
      body: renderText(r, project, tone, nameOf, company),
      createdAt: nowIso(),
      readBy: [viewerId],
    });
    shared(r, project.name, title);
    setOpen(false);
    toast(`v${r.version} notu “${title}” konuşmasına gönderildi`, "success", {
      label: "Aç",
      run: () => router.push(`/sohbet?k=${threadId}`),
    });
  };

  return (
    <>
      <Button ref={anchor} variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <MessageSquareShare />
        Sohbete gönder
      </Button>
      <Floating anchor={anchor} open={open} onClose={() => setOpen(false)} width={264} label="Konuşma seç">
        <p className="px-3 pt-3 pb-1.5 text-xs font-medium text-muted-foreground">Kime gönderilsin?</p>
        <ul className="max-h-72 overflow-y-auto p-1.5 pt-0">
          {threads.map((t) => (
            <li key={t.thread.id}>
              <button
                type="button"
                onClick={() => go(t.thread.id, t.title)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-muted"
              >
                {t.thread.kind === "GROUP" ? (
                  <span className="grid size-7 place-items-center rounded-full bg-muted text-sm">
                    {t.thread.emoji ?? "💬"}
                  </span>
                ) : (
                  <Avatar name={t.title} size="sm" />
                )}
                <span className="truncate">{t.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </Floating>
    </>
  );
}
