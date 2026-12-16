import { cn } from "@/lib/utils";
import type { AttachmentKind } from "@/server/types";

/** Dosya türü → çizim + rozet rengi (--file-* token'ları). */
export type FileType = "text" | "doc" | "pdf" | "md" | "sheet" | "csv" | "archive" | "slide" | "data" | "code" | "image" | "video";

type Meta = { sketch: "lines" | "heading" | "table" | "zip" | "slide" | "braces" | "code" | "image" | "video"; badge: string; label: string };

const META: Record<FileType, Meta> = {
  text: { sketch: "lines", badge: "bg-file-text", label: "TXT" },
  doc: { sketch: "lines", badge: "bg-file-doc", label: "DOC" },
  pdf: { sketch: "lines", badge: "bg-file-pdf", label: "PDF" },
  md: { sketch: "heading", badge: "bg-file-text", label: "MD" },
  sheet: { sketch: "table", badge: "bg-file-sheet", label: "XLS" },
  csv: { sketch: "table", badge: "bg-file-sheet", label: "CSV" },
  archive: { sketch: "zip", badge: "bg-file-archive", label: "ZIP" },
  slide: { sketch: "slide", badge: "bg-file-slide", label: "PPT" },
  data: { sketch: "braces", badge: "bg-file-data", label: "JSON" },
  code: { sketch: "code", badge: "bg-file-code", label: "CODE" },
  image: { sketch: "image", badge: "bg-file-image", label: "IMG" },
  video: { sketch: "video", badge: "bg-file-video", label: "VIDEO" },
};

const EXT: Record<string, FileType> = {
  txt: "text", log: "text", doc: "doc", docx: "doc", pdf: "pdf", md: "md", mdx: "md",
  xls: "sheet", xlsx: "sheet", csv: "csv", zip: "archive", tar: "archive", gz: "archive", rar: "archive", "7z": "archive",
  ppt: "slide", pptx: "slide", key: "slide", json: "data", xml: "data", yml: "data", yaml: "data",
  css: "code", js: "code", ts: "code", tsx: "code", html: "code", php: "code", sql: "code",
  png: "image", jpg: "image", jpeg: "image", gif: "image", webp: "image", svg: "image",
  mp4: "video", mov: "video", webm: "video", mkv: "video",
};

export function extOf(name: string) {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i + 1).toLowerCase() : "";
}

/**
 * Dosya adı ve türünden çizim tipi. Uzantı açıkça görsel ya da videoysa o kazanır (.png hiçbir zaman VIDEO
 * rozeti almaz); uzantısız ya da bilinmeyen uzantılı eklerde tür (kind) belirler.
 */
export function fileTypeOf(name: string, kind?: AttachmentKind): FileType {
  const byExt = EXT[extOf(name)];
  if (byExt === "image" || byExt === "video") return byExt;
  if (kind === "VIDEO") return "video";
  if (kind === "IMAGE") return "image";
  return byExt ?? "text";
}

/** Rozette görünen kısa ad: uzantı (çok uzunsa türün adı) */
export function fileBadge(name: string, kind?: AttachmentKind) {
  const t = fileTypeOf(name, kind);
  const e = extOf(name);
  if (t === "video") return "VIDEO";
  return e && e.length <= 4 ? e.toUpperCase() : META[t].label;
}

/** Dosya kategorisi (depolama özeti için) */
export function fileCategory(name: string, kind?: AttachmentKind): "image" | "video" | "doc" | "archive" {
  const t = fileTypeOf(name, kind);
  if (t === "image") return "image";
  if (t === "video") return "video";
  if (t === "archive") return "archive";
  return "doc";
}

const SIZES = {
  sm: { box: "h-10 w-8 rounded-md p-1", badge: "text-[6.5px] px-1 py-[1px] rounded-[3px] -right-1 bottom-1" },
  md: { box: "h-14 w-11 rounded-lg p-1.5", badge: "text-[8px] px-1.5 py-[2px] rounded-[4px] -right-1.5 bottom-1.5" },
  lg: { box: "h-28 w-22 rounded-xl p-3", badge: "text-[11px] px-2 py-[3px] rounded-md -right-2.5 bottom-3" },
};

/** Minyatür belge kartı: içerik çizimi + renkli uzantı rozeti. */
export function FileTypeIcon({
  name,
  kind,
  size = "md",
  className,
}: {
  name: string;
  kind?: AttachmentKind;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const t = fileTypeOf(name, kind);
  const m = META[t];
  const s = SIZES[size];
  return (
    <span aria-hidden className={cn("relative inline-block shrink-0 border border-border bg-muted shadow-sm", s.box, className)}>
      <svg viewBox="0 0 40 52" className="size-full text-muted-foreground" fill="currentColor">
        <Sketch kind={m.sketch} />
      </svg>
      <span className={cn("absolute font-mono font-semibold leading-none tracking-wide text-white shadow-sm", m.badge, s.badge)}>{fileBadge(name, kind)}</span>
    </span>
  );
}

function Sketch({ kind }: { kind: Meta["sketch"] }) {
  const line = (y: number, w: number, x = 4, o = 0.35) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height="2.4" rx="1.2" opacity={o} />;
  switch (kind) {
    case "lines":
      return <>{[line(5, 20, 4, 0.6), line(11, 30), line(16, 26), line(21, 30), line(26, 22), line(31, 28), line(36, 18)]}</>;
    case "heading":
      return (
        <>
          <text x="3" y="11" fontSize="9" fontFamily="monospace" opacity="0.6">#</text>
          {[line(6, 18, 11, 0.6), line(16, 30), line(21, 24), line(26, 28), line(31, 20)]}
        </>
      );
    case "table":
      return (
        <g>
          {[0, 1, 2, 3, 4, 5].map((r) =>
            [0, 1, 2].map((c) => (
              <rect key={`${r}${c}`} x={4 + c * 11} y={4 + r * 6.5} width="9.5" height="5" rx="1" opacity={r === 0 ? 0.6 : 0.28} />
            )),
          )}
        </g>
      );
    case "zip":
      return (
        <g opacity="0.55">
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} x={i % 2 ? 20 : 16} y={3 + i * 4.6} width="4" height="3" rx="0.8" />
          ))}
          <rect x="15.5" y="35" width="9" height="7" rx="1.6" />
        </g>
      );
    case "slide":
      return (
        <>
          <rect x="4" y="5" width="32" height="20" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.5" />
          <circle cx="20" cy="13" r="3.4" fill="var(--sunset-1)" opacity="0.85" />
          <rect x="11" y="19" width="18" height="2.2" rx="1.1" opacity="0.4" />
          {[line(30, 22), line(35, 28), line(40, 16)]}
        </>
      );
    case "braces":
      return (
        <>
          <text x="3" y="11" fontSize="10" fontFamily="monospace" opacity="0.55">{"{"}</text>
          {[line(14, 10, 9), line(14, 12, 22, 0.55), line(20, 8, 9), line(20, 14, 20, 0.55), line(26, 12, 9), line(26, 9, 24, 0.55)]}
          <text x="3" y="40" fontSize="10" fontFamily="monospace" opacity="0.55">{"}"}</text>
        </>
      );
    case "code":
      return (
        <>
          {[line(5, 8, 4, 0.55), line(5, 14, 14, 0.3), line(11, 10, 8, 0.55), line(11, 12, 20, 0.3), line(17, 6, 12, 0.55), line(17, 10, 20, 0.3), line(23, 12, 8, 0.55), line(29, 9, 4, 0.55), line(29, 6, 15, 0.3)]}
        </>
      );
    case "image":
      return (
        <>
          <rect x="4" y="5" width="32" height="26" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.5" />
          <circle cx="20" cy="14" r="4" fill="var(--sunset-1)" opacity="0.85" />
          <rect x="10" y="22" width="20" height="2.4" rx="1.2" opacity="0.4" />
          {[line(36, 22), line(41, 14)]}
        </>
      );
    case "video":
      return (
        <>
          <rect x="4" y="5" width="32" height="24" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.5" />
          <path d="M16.5 11.5v11l9-5.5z" fill="var(--file-video)" />
          {[line(34, 22), line(39, 14)]}
        </>
      );
  }
}
