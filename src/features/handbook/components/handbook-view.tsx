"use client";

import { motion } from "motion/react";
import { ListTree, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { useIsDesktop } from "@/hooks/use-media";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { HandbookData, HandbookPageView } from "@/server/repo";
import { audit } from "@/stores/audit";
import { useWorkspace } from "@/stores/workspace";
import {
  archivePage,
  deleteSection,
  markRead,
  markReviewed,
  pageHistory,
  remindUnsigned,
  resetSignatures,
  restoreVersion,
  saveSection,
  savePage,
  setOnboarding,
  setPageMeta,
  signPage,
} from "../actions";
import { plainText, snippet } from "../markup";
import { canManage, canReview } from "../rules";
import { foldTr, type HbSection, type HbVersion } from "../types";
import { Cover, type CoverPage } from "./cover";
import { Editor, type Draft } from "./editor";
import { IndexNav, SearchBox, type NavPage, type SearchHit } from "./index-nav";
import { PageToc, Reader } from "./reader";
import { HistorySheet, PageSettingsSheet, RouteSheet, SectionSheet, SignReportSheet } from "./sheets";

type Fresh = HandbookPageView["fresh"];
type Editing = { pageId: string | null; base: number; original: Draft };

const URL_BASE = "/el-kitabi";

/**
 * El kitabı: solda bölümler (ve arama), ortada okuma sütunu ya da düzenleyici, sağda "Bu sayfada".
 * Sayfalar arasında gezinmek sunucuya gitmez (hepsi elde); adres çubuğu `?sayfa=` ile eşlenir.
 */
export function HandbookView({
  data,
  initialPage,
  initialQuery,
  route,
}: {
  data: HandbookData;
  initialPage?: string;
  initialQuery?: string;
  route: boolean;
}) {
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const desktop = useIsDesktop();
  const v = data.viewer;
  const ro = data.viewOnly;
  const manage = canManage(v) && !ro;
  const canWrite = !ro;

  const pageOf = useCallback(
    (id: string | null) => (id ? data.pages.find((p) => p.id === id) : undefined),
    [data.pages],
  );
  const sectionOf = (id: string) => data.sections.find((s) => s.id === id);
  const nameOf = useCallback(
    (id: string) => (id === "sistem" ? "Günce" : firstName(data.people.find((p) => p.id === id)?.name ?? "Biri")),
    [data.people],
  );

  const [current, setCurrent] = useState<string | null>(() =>
    initialPage && pageOf(initialPage) ? initialPage : null,
  );
  const [query, setQuery] = useState(initialQuery ?? "");
  // Sayfa açıldığı andaki "son okumadan beri değişenler" (okundu yazılınca kaybolmasın diye saklanır)
  const [freshSnap, setFreshSnap] = useState<Record<string, Fresh | null>>(() => {
    const p = initialPage ? pageOf(initialPage) : undefined;
    return p ? { [p.id]: p.fresh ?? null } : {};
  });
  const [readLocal, setReadLocal] = useState<Record<string, number>>({});
  const [signLocal, setSignLocal] = useState<Record<string, string>>({});
  const [justSigned, setJustSigned] = useState<string | null>(null);
  const [signBusy, setSignBusy] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<{ pageId: string; versions: HbVersion[] | null } | null>(null);
  const [settings, setSettings] = useState(false);
  const [report, setReport] = useState<string | null>(null);
  const [routeOpen, setRouteOpen] = useState(false);
  const [sectionEdit, setSectionEdit] = useState<{ section: HbSection | null } | null>(null);
  const [drawer, setDrawer] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const page = pageOf(current);
  // Açık sayfa başkası tarafından kaldırıldıysa kapağa dönülür
  if (current && !page && !editing) setCurrent(null);

  const readVersion = (p: HandbookPageView) => Math.max(p.readVersion, readLocal[p.id] ?? 0);
  const signedAtOf = (p: HandbookPageView) => signLocal[`${p.id}:${p.signEpoch}`] ?? p.signedAt;
  const changedSinceRead = (p: HandbookPageView) => {
    const r = readVersion(p);
    return r > 0 && r < p.version;
  };

  /* ─── Gezinme ─── */
  const go = useCallback(
    (id: string | null, push = true) => {
      setCurrent(id);
      setDrawer(false);
      setJustSigned(null);
      if (id) {
        const p = pageOf(id);
        if (p) setFreshSnap((s) => (id in s ? s : { ...s, [id]: p.fresh ?? null }));
      }
      if (push) {
        const qs = new URLSearchParams();
        if (id) qs.set("sayfa", id);
        window.history.pushState(null, "", qs.size ? `${URL_BASE}?${qs}` : URL_BASE);
      }
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    },
    [pageOf],
  );

  const open = (id: string | null) => {
    if (editing && dirty && !window.confirm("Kaydedilmemiş değişiklikler var. Sayfadan çıkılsın mı?")) return;
    setEditing(null);
    setDraft(null);
    go(id);
  };

  useEffect(() => {
    const onPop = () => {
      const id = new URLSearchParams(window.location.search).get("sayfa");
      setEditing(null);
      setDraft(null);
      go(id && pageOf(id) ? id : null, false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [go, pageOf]);

  // "/" ile arama
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest("input, textarea, select, [contenteditable=true]") || t.isContentEditable)) return;
      e.preventDefault();
      if (!desktop) setDrawer(true);
      requestAnimationFrame(() => searchRef.current?.focus());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [desktop]);

  // Okundu: sayfa açık kaldıktan kısa süre sonra (bakış modunda yazılmaz)
  useEffect(() => {
    if (!page || editing || ro) return;
    if (readVersion(page) >= page.version) return;
    const id = page.id;
    const version = page.version;
    const t = setTimeout(() => {
      void markRead({ pageId: id, version }).then((r) => {
        if (r.ok) setReadLocal((s) => ({ ...s, [id]: Math.max(s[id] ?? 0, version) }));
      });
    }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.id, page?.version, editing, ro]);

  /* ─── Düzenleme ─── */
  const dirty =
    !!editing &&
    !!draft &&
    (draft.title !== editing.original.title ||
      draft.body !== editing.original.body ||
      draft.sectionId !== editing.original.sectionId);

  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const startEdit = (p: HandbookPageView) => {
    if (ro) return;
    const d: Draft = { title: p.title, body: p.body, sectionId: p.sectionId, note: "", important: false };
    setEditing({ pageId: p.id, base: p.version, original: d });
    setDraft(d);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };
  const startNew = (sectionId?: string) => {
    if (ro) return;
    const d: Draft = {
      title: "",
      body: "",
      sectionId: sectionId ?? page?.sectionId ?? data.sections[0]?.id ?? "",
      note: "",
      important: false,
    };
    setEditing({ pageId: null, base: 0, original: d });
    setDraft(d);
    setDrawer(false);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };
  const cancelEdit = () => {
    setEditing(null);
    setDraft(null);
  };

  const fail = (error: string) => {
    toast(error, "info");
    return false;
  };

  const save = async () => {
    if (!editing || !draft || saving) return;
    if (draft.title.trim().length < 2) return fail("Sayfaya bir başlık ver");
    setSaving(true);
    const r = await savePage({
      id: editing.pageId ?? undefined,
      sectionId: draft.sectionId,
      title: draft.title,
      body: draft.body,
      note: draft.note.trim() || undefined,
      baseVersion: editing.base,
      important: draft.important,
    }).catch(() => null);
    setSaving(false);
    if (!r) return fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return fail(r.error);
    if (r.changed) {
      audit(
        editing.pageId ? "handbook.update" : "handbook.create",
        { type: "handbook", id: r.id, name: draft.title.trim() },
        [
          ...(draft.note.trim() ? [`Not: ${draft.note.trim()}`] : []),
          ...(draft.important ? ["İmzalar yenilendi"] : []),
        ],
      );
      toast(
        editing.pageId ? (draft.important ? "Kaydedildi, imzalar yenilendi" : "Kaydedildi") : "Sayfa açıldı",
        "success",
      );
    }
    setReadLocal((s) => ({ ...s, [r.id]: r.version }));
    setFreshSnap((s) => ({ ...s, [r.id]: null }));
    setEditing(null);
    setDraft(null);
    go(r.id, r.id !== current);
    router.refresh();
    return true;
  };

  /* ─── Sayfa eylemleri ─── */
  const sign = async () => {
    if (!page || signBusy) return;
    setSignBusy(true);
    const r = await signPage({ pageId: page.id, version: page.version }).catch(() => null);
    setSignBusy(false);
    if (!r) return fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return fail(r.error);
    setSignLocal((s) => ({ ...s, [`${page.id}:${page.signEpoch}`]: r.at }));
    setReadLocal((s) => ({ ...s, [page.id]: page.version }));
    setJustSigned(page.id);
    toast("İmzalandı. Teşekkürler!", "success");
    router.refresh();
  };

  const reviewed = async () => {
    if (!page) return;
    const r = await markReviewed({ pageId: page.id }).catch(() => null);
    if (!r) return fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return fail(r.error);
    audit("handbook.review", { type: "handbook", id: page.id, name: page.title });
    toast("Toz alındı, sayfa güncel sayılıyor", "success");
    router.refresh();
  };

  const openHistory = async () => {
    if (!page) return;
    const id = page.id;
    setHistory({ pageId: id, versions: null });
    const r = await pageHistory({ pageId: id }).catch(() => null);
    if (!r || !r.ok) {
      setHistory(null);
      return fail(r && !r.ok ? r.error : "Bağlantı koptu, tekrar dene");
    }
    setHistory((h) => (h?.pageId === id ? { pageId: id, versions: r.versions } : h));
  };

  const restore = async (n: number) => {
    if (!page) return;
    const r = await restoreVersion({ pageId: page.id, n, baseVersion: page.version }).catch(() => null);
    if (!r) return void fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return void fail(r.error);
    audit("handbook.restore", { type: "handbook", id: page.id, name: page.title }, [`${n}. sürüme dönüldü`]);
    setReadLocal((s) => ({ ...s, [page.id]: r.version }));
    setFreshSnap((s) => ({ ...s, [page.id]: null }));
    setHistory(null);
    toast(`${n}. sürüme dönüldü`, "success");
    router.refresh();
  };

  const meta = async (patch: { required?: boolean; ownerId?: string | null }) => {
    if (!page) return;
    const r = await setPageMeta({ pageId: page.id, ...patch }).catch(() => null);
    if (!r) return void fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return void fail(r.error);
    if (patch.required !== undefined) {
      audit("handbook.require", { type: "handbook", id: page.id, name: page.title }, [
        patch.required ? "Okunması gerekli oldu" : "Okunması gerekli değil",
      ]);
      toast(patch.required ? "Artık okunması gerekli; herkese haber gitti" : "Okuma zorunluluğu kalktı", "success");
    } else {
      audit("handbook.owner", { type: "handbook", id: page.id, name: page.title }, [
        `Sorumlu: ${patch.ownerId ? (data.people.find((p) => p.id === patch.ownerId)?.name ?? "") : "yok"}`,
      ]);
      toast("Sorumlu değişti", "success");
    }
    router.refresh();
  };

  const resign = async () => {
    if (!page) return;
    const r = await resetSignatures({ pageId: page.id }).catch(() => null);
    if (!r) return void fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return void fail(r.error);
    audit("handbook.resign", { type: "handbook", id: page.id, name: page.title });
    toast("İmzalar yenilendi; herkese haber gitti", "success");
    setSettings(false);
    router.refresh();
  };

  const archive = async () => {
    if (!page) return;
    const p = page;
    const r = await archivePage({ pageId: p.id, archived: true }).catch(() => null);
    if (!r) return void fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return void fail(r.error);
    audit("handbook.delete", { type: "handbook", id: p.id, name: p.title });
    setSettings(false);
    go(null);
    router.refresh();
    toast(`“${p.title}” kaldırıldı`, "info", {
      label: "Geri al",
      run: async () => {
        const u = await archivePage({ pageId: p.id, archived: false }).catch(() => null);
        if (u?.ok) router.refresh();
        else toast(u && !u.ok ? u.error : "Geri alınamadı", "info");
      },
    });
  };

  const remind = async (pageId: string) => {
    const r = await remindUnsigned({ pageId }).catch(() => null);
    if (!r) return void fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return void fail(r.error);
    toast(r.count ? `${r.count} kişiye hatırlatıldı` : "Hatırlatılacak kimse kalmadı", "success");
  };

  const saveRoute = async (ids: string[]) => {
    const r = await setOnboarding({ ids }).catch(() => null);
    if (!r) return void fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return void fail(r.error);
    audit("handbook.route", { type: "handbook", id: "rota", name: "Yeni gelen rotası" }, [`${ids.length} sayfa`]);
    toast("Rota kaydedildi", "success");
    setRouteOpen(false);
    router.refresh();
  };

  const onSaveSection = async (title: string, emoji: string) => {
    const s = sectionEdit?.section;
    const r = await saveSection({ id: s?.id, title, emoji }).catch(() => null);
    if (!r) return fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return fail(r.error);
    toast(s ? "Bölüm güncellendi" : "Bölüm eklendi", "success");
    router.refresh();
    return true;
  };
  const onDeleteSection = async () => {
    const s = sectionEdit?.section;
    if (!s) return;
    const r = await deleteSection({ id: s.id }).catch(() => null);
    if (!r) return void fail("Bağlantı koptu, tekrar dene");
    if (!r.ok) return void fail(r.error);
    toast("Bölüm kaldırıldı", "info");
    setSectionEdit(null);
    router.refresh();
  };

  /* ─── Türetilen ─── */
  const navPages: NavPage[] = data.pages.map((p) => ({
    id: p.id,
    sectionId: p.sectionId,
    title: p.title,
    changed: changedSinceRead(p) && current !== p.id,
    needsSign: p.required && !signedAtOf(p),
    stale: p.stale,
  }));

  const texts = useMemo(() => new Map(data.pages.map((p) => [p.id, plainText(p.body)])), [data.pages]);
  const hits: SearchHit[] = useMemo(() => {
    const q = foldTr(query.trim());
    if (q.length < 2) return [];
    return data.pages
      .map((p) => {
        const inTitle = foldTr(p.title).includes(q);
        const snip = snippet(texts.get(p.id) ?? "", query);
        if (!inTitle && !snip) return null;
        const s = data.sections.find((x) => x.id === p.sectionId);
        return {
          id: p.id,
          title: p.title,
          section: s ? `${s.emoji} ${s.title}` : "",
          snippet: snip,
          score: inTitle ? 0 : 1,
        };
      })
      .filter((x): x is SearchHit & { score: number } => !!x)
      .sort((a, b) => a.score - b.score);
  }, [query, data.pages, data.sections, texts]);

  const coverPages: CoverPage[] = data.pages.map((p) => ({
    id: p.id,
    title: p.title,
    sectionEmoji: sectionOf(p.sectionId)?.emoji ?? "📄",
    read: readVersion(p) > 0,
    changed: changedSinceRead(p),
    needsSign: p.required && !signedAtOf(p),
    signedBefore: p.signedBefore,
    stale: p.stale,
    reviewedAt: p.reviewedAt,
    ownerId: p.ownerId,
    onboarding: p.onboarding,
    onboardingOrder: p.onboardingOrder,
    required: p.required,
  }));

  const signCount = (id: string) => {
    const rows = data.signReport?.[id];
    return rows
      ? {
          signed: rows.filter((r) => r.at || (id === page?.id && r.userId === v.id && signedAtOf(page))).length,
          total: rows.length,
        }
      : undefined;
  };
  const signSummary = data.signReport
    ? data.pages.filter((p) => p.required).map((p) => ({ id: p.id, title: p.title, ...signCount(p.id)! }))
    : null;

  const idx = page ? data.pages.findIndex((p) => p.id === page.id) : -1;
  const prev = idx > 0 ? data.pages[idx - 1] : undefined;
  const next = idx >= 0 && idx < data.pages.length - 1 ? data.pages[idx + 1] : undefined;
  const owner = page?.ownerId ? data.people.find((p) => p.id === page.ownerId) : undefined;
  const editPage = editing?.pageId ? pageOf(editing.pageId) : undefined;
  const signedTotal = data.pages.filter((p) => p.required && !signedAtOf(p)).length;

  const nav = (
    <IndexNav
      sections={data.sections}
      pages={navPages}
      current={current}
      query={query}
      hits={hits}
      canWrite={canWrite}
      manage={manage}
      onOpen={open}
      onNewPage={startNew}
      onNewSection={() => setSectionEdit({ section: null })}
      onEditSection={(s) => setSectionEdit({ section: s })}
    />
  );

  const searching = query.trim().length >= 2;

  return (
    <div className="space-y-5">
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-4 pt-2 lg:flex-row lg:items-end lg:justify-between lg:pt-0"
      >
        <div>
          <h1 className="font-display text-[2rem] leading-tight font-semibold tracking-tight lg:text-[2.75rem]">
            El kitabı
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.pages.length} sayfa
            {signedTotal > 0 && (
              <>
                {" "}
                · <span className="text-primary">{signedTotal} sayfa imzanı bekliyor</span>
              </>
            )}
            {ro && <> · bakış modu</>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawer(true)}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium lg:hidden"
          >
            <ListTree className="size-4" /> Bölümler
          </button>
          {canWrite && !editing && (
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => startNew()}
              className="ml-auto inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_8px_20px_-8px_var(--primary)] lg:ml-0"
            >
              <Plus className="size-4" /> Sayfa
            </motion.button>
          )}
        </div>
      </motion.header>

      <div
        className={cn(
          "grid gap-6",
          !editing && "lg:grid-cols-[15rem_minmax(0,1fr)]",
          !editing && page && "xl:grid-cols-[15rem_minmax(0,1fr)_12.5rem] 2xl:gap-10",
        )}
      >
        {!editing && (
          <aside className="hidden lg:block">
            <div className="sticky top-[calc(var(--viewas,0px)+5.75rem)] max-h-[calc(100dvh-var(--viewas,0px)-6.5rem)] space-y-4 overflow-y-auto pr-1 pb-6">
              <SearchBox ref={desktop ? searchRef : undefined} value={query} onChange={setQuery} />
              {nav}
            </div>
          </aside>
        )}

        <main className="min-w-0">
          {!desktop && !editing && searching && <div className="mb-5">{nav}</div>}
          {editing && draft ? (
            <Editor
              draft={draft}
              onChange={setDraft}
              sections={data.sections}
              refs={editPage?.refs ?? {}}
              nameOf={nameOf}
              isNew={!editing.pageId}
              dirty={dirty}
              canImportant={manage && !!editPage?.required}
              busy={saving}
              desktop={desktop}
              onSave={() => void save()}
              onCancel={cancelEdit}
            />
          ) : page ? (
            <Reader
              key={page.id}
              page={page}
              section={sectionOf(page.sectionId) ?? { title: "", emoji: "📄" }}
              fresh={freshSnap[page.id] ?? undefined}
              query={searching ? query : undefined}
              now={data.now}
              viewer={v}
              owner={owner}
              canWrite={canWrite}
              canReview={canReview(page, v)}
              manage={manage}
              readOnly={ro}
              signedAt={signedAtOf(page)}
              justSigned={justSigned === page.id}
              signBusy={signBusy}
              signCount={signCount(page.id)}
              prev={prev}
              next={next}
              nameOf={nameOf}
              onEdit={() => startEdit(page)}
              onHistory={() => void openHistory()}
              onSettings={() => setSettings(true)}
              onReport={() => setReport(page.id)}
              onReviewed={() => void reviewed()}
              onSign={() => void sign()}
              onOpen={open}
            />
          ) : (
            <Cover
              pages={coverPages}
              recent={data.recent}
              now={data.now}
              viewerId={v.id}
              manage={manage}
              highlightRoute={route}
              signSummary={signSummary}
              nameOf={nameOf}
              onOpen={open}
              onEditRoute={() => setRouteOpen(true)}
              onReport={setReport}
            />
          )}
        </main>

        {!editing && page && (
          <aside className="hidden xl:block">
            <div className="sticky top-[calc(var(--viewas,0px)+6.25rem)]">
              <PageToc body={page.body} owner={owner} reviewedAt={page.reviewedAt} now={data.now} />
            </div>
          </aside>
        )}
      </div>

      {/* Mobil: bölümler çekmecesi */}
      <Sheet open={drawer && !desktop} onClose={() => setDrawer(false)} title="Bölümler">
        <div className="space-y-4 px-4 pb-6">
          <SearchBox ref={desktop ? undefined : searchRef} value={query} onChange={setQuery} />
          {nav}
        </div>
      </Sheet>

      <HistorySheet
        open={!!history}
        onClose={() => setHistory(null)}
        versions={history?.versions ?? null}
        loading={!!history && !history.versions}
        current={page?.version ?? 0}
        refs={page?.refs ?? {}}
        now={data.now}
        nameOf={nameOf}
        readOnly={ro}
        onRestore={restore}
      />

      {page && manage && (
        <PageSettingsSheet
          open={settings}
          onClose={() => setSettings(false)}
          title={page.title}
          required={page.required}
          ownerId={page.ownerId}
          people={data.people}
          onRequired={(required) => meta({ required })}
          onOwner={(ownerId) => meta({ ownerId })}
          onResign={resign}
          onArchive={archive}
        />
      )}

      {data.signReport && (
        <SignReportSheet
          open={!!report && !!data.signReport[report]}
          onClose={() => setReport(null)}
          title={pageOf(report)?.title ?? ""}
          rows={report ? (data.signReport[report] ?? []) : []}
          people={data.people}
          now={data.now}
          readOnly={ro}
          onRemind={() => (report ? remind(report) : Promise.resolve())}
        />
      )}

      {manage && (
        <RouteSheet
          open={routeOpen}
          onClose={() => setRouteOpen(false)}
          pages={data.pages}
          sections={data.sections}
          initial={routeIds(data.pages)}
          onSave={saveRoute}
        />
      )}

      <SectionSheet
        open={!!sectionEdit}
        onClose={() => setSectionEdit(null)}
        section={sectionEdit?.section ?? null}
        canDelete={manage}
        onSave={onSaveSection}
        onDelete={onDeleteSection}
      />
    </div>
  );
}

/** Rotadaki sayfalar, sırasıyla (aynı dizi kimliği korunsun diye önbellekli) */
const routeCache = new WeakMap<object, string[]>();
function routeIds(pages: HandbookPageView[]) {
  let ids = routeCache.get(pages);
  if (!ids) {
    ids = pages
      .filter((p) => p.onboarding)
      .sort((a, b) => a.onboardingOrder - b.onboardingOrder)
      .map((p) => p.id);
    routeCache.set(pages, ids);
  }
  return ids;
}
