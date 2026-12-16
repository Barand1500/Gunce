/** Onay masasındaki kalem türleri ve adres parametresi (`/onay?tur=izin`). Sunucu ve tarayıcı ortak. */
export type DeskKind = "report" | "task" | "expense" | "leave";

export const KIND_PARAM: Record<DeskKind, string> = { report: "rapor", task: "gorev", expense: "harcama", leave: "izin" };

export const kindFromParam = (p?: string): DeskKind | null =>
  (Object.keys(KIND_PARAM) as DeskKind[]).find((k) => KIND_PARAM[k] === p) ?? null;
