"use client";

import { BookOpen, Hourglass, PenLine, Plus, Search, X } from "lucide-react";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import type { HbSection } from "../types";
import { Highlight } from "./render";

export type NavPage = {
  id: string;
  sectionId: string;
  title: string;
  /** Son okumadan beri değişti */
  changed: boolean;
  /** İmzanı bekliyor */
  needsSign: boolean;
  stale: boolean;
};

export type SearchHit = { id: string; title: string; section: string; snippet: string | null };

/** Aramada `/` ile odaklanan kutu */
export const SearchBox = forwardRef<
  HTMLInputElement,
  { value: string; onChange: (v: string) => void; className?: string }
>(function SearchBox({ value, onChange, className }, ref) {
  return (
    <label className={cn("relative block", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            onChange("");
            e.currentTarget.blur();
          }
        }}
        placeholder="El kitabında ara"
        aria-label="El kitabında ara"
        className="h-10 w-full rounded-full border border-border bg-card pr-9 pl-10 text-sm outline-none placeholder:text-muted-foreground/80 focus:border-primary/60 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Aramayı temizle"
          className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted"
        >
          <X className="size-3.5" />
        </button>
      ) : (
        <kbd className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded border border-border px-1.5 font-mono text-[10px] text-muted-foreground">
          /
        </kbd>
      )}
    </label>
  );
});

/** Sol sütun: bölümler ve sayfalar (aramada sonuçlar) */
export function IndexNav({
  sections,
  pages,
  current,
  query,
  hits,
  canWrite,
  manage,
  onOpen,
  onNewPage,
  onNewSection,
  onEditSection,
}: {
  sections: HbSection[];
  pages: NavPage[];
  current: string | null;
  query: string;
  hits: SearchHit[];
  canWrite: boolean;
  manage: boolean;
  onOpen: (id: string | null) => void;
  onNewPage: (sectionId: string) => void;
  onNewSection: () => void;
  onEditSection: (s: HbSection) => void;
}) {
  if (query.trim().length >= 2) {
    return (
      <nav aria-label="Arama sonuçları" className="pt-1">
        <p className="px-3 pb-2 text-xs text-muted-foreground">
          {hits.length ? `${hits.length} sayfada geçiyor` : "Hiçbir sayfada geçmiyor"}
        </p>
        <ul className="space-y-0.5">
          {hits.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => onOpen(h.id)}
                className={cn(
                  "w-full rounded-xl px-3 py-2 text-left transition-colors hover:bg-muted",
                  current === h.id && "bg-muted",
                )}
              >
                <span className="block text-sm font-medium">
                  <Highlight text={h.title} query={query} />
                </span>
                <span className="block text-[11px] text-muted-foreground">{h.section}</span>
                {h.snippet && (
                  <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">
                    <Highlight text={h.snippet} query={query} />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  return (
    <nav aria-label="El kitabının bölümleri" className="space-y-5">
      <button
        type="button"
        onClick={() => onOpen(null)}
        aria-current={current === null ? "page" : undefined}
        className={cn(
          "relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-muted",
          current === null ? "bg-muted text-foreground" : "text-muted-foreground",
        )}
      >
        <BookOpen className="size-4" /> Kapak
      </button>
      {sections.map((s) => {
        const list = pages.filter((p) => p.sectionId === s.id);
        return (
          <div key={s.id} className="group/sec">
            <div className="flex items-center gap-1 px-3 pb-1">
              <button
                type="button"
                onClick={() => manage && onEditSection(s)}
                tabIndex={manage ? 0 : -1}
                className={cn(
                  "flex min-w-0 flex-1 items-center gap-2 text-left text-[13px] font-semibold text-foreground",
                  manage ? "cursor-pointer" : "cursor-default",
                )}
                title={manage ? "Bölümü düzenle" : undefined}
              >
                <span aria-hidden className="text-base leading-none">
                  {s.emoji}
                </span>
                <span className="truncate">{s.title}</span>
              </button>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => onNewPage(s.id)}
                  aria-label={`${s.title} bölümüne sayfa ekle`}
                  title="Bu bölüme sayfa ekle"
                  className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground lg:opacity-0 lg:group-hover/sec:opacity-100 lg:focus-visible:opacity-100"
                >
                  <Plus className="size-3.5" />
                </button>
              )}
            </div>
            {list.length ? (
              <ul className="ml-[1.15rem] border-l border-border">
                {list.map((p) => {
                  const on = current === p.id;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => onOpen(p.id)}
                        aria-current={on ? "page" : undefined}
                        className={cn(
                          "relative -ml-px flex w-full items-center gap-2 border-l py-1.5 pr-2 pl-4 text-left text-sm transition-colors",
                          on
                            ? "border-primary font-medium text-foreground"
                            : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{p.title}</span>
                        {p.needsSign && (
                          <PenLine className="size-3.5 shrink-0 text-primary" aria-label="İmzanı bekliyor" />
                        )}
                        {p.changed && (
                          <span
                            aria-label="Son okumandan beri değişti"
                            title="Son okumandan beri değişti"
                            className="size-2 shrink-0 rounded-full bg-marker ring-1 ring-warning/50"
                          />
                        )}
                        {p.stale && (
                          <Hourglass className="size-3 shrink-0 text-muted-foreground/70" aria-label="Tozlanıyor" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="ml-[1.15rem] border-l border-border py-1 pl-4 text-xs text-muted-foreground/80">
                Henüz sayfa yok
              </p>
            )}
          </div>
        );
      })}
      {canWrite && (
        <button
          type="button"
          onClick={onNewSection}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Plus className="size-4" /> Bölüm ekle
        </button>
      )}
    </nav>
  );
}
