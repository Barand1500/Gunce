"use client";

import { AnimatePresence, motion } from "motion/react";
import { Building2, Check, ChevronRight, ImagePlus, MapPinned, Plus, Search, Trash2, UserX } from "lucide-react";
import { useRef, useState } from "react";
import { GunceMark } from "@/components/brand/gunce-logo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { TimeSelect } from "@/components/ui/time-select";
import { cn } from "@/lib/utils";
import type { User } from "@/server/types";
import { BRANCH_ICONS, useSettings, type Branch, type Company } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { Chips, Field, FieldGrid, LineArea, LineInput, Panel, Row, Warn, dayRange, useAutosave } from "./parts";

/** Şirket sekmesi: şirket bilgileri · şubeler */
export function CompanyTab({ people }: { people: User[] }) {
  return (
    <div className="space-y-5">
      <CompanyInfo />
      <BranchesPanel users={people} />
    </div>
  );
}

/* ─── Şirket bilgileri ───────────────────────────────────── */

/** Seçilen görseli 256 px'e küçültüp data URL yapar (tarayıcıda saklanabilsin) */
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 256 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL(file.type === "image/jpeg" ? "image/jpeg" : "image/png", 0.9));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("görsel okunamadı"));
    };
    img.src = url;
  });
}

const isEmail = (s: string) => !s || /^\S+@\S+\.\S+$/.test(s);

/** Logo dosya seçicisini dışarıdan (ör. üstteki büyük logoya dokununca) açmak için */
export const LOGO_INPUT_ID = "set-logo-input";

function CompanyInfo() {
  const toast = useWorkspace((s) => s.toast);
  const company = useSettings((s) => s.company);
  const save = useSettings((s) => s.setCompany);
  const d = useAutosave<Company>(company, save, {
    delay: 600,
    valid: (c) => !!c.name.trim() && isEmail(c.email),
  });
  const v = d.value;
  const file = useRef<HTMLInputElement>(null);

  const pick = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast("Logo bir görsel olmalı", "info");
    if (f.size > 5 * 1024 * 1024) return toast("Logo en fazla 5 MB olabilir", "info");
    try {
      d.set({ logo: await shrink(f) });
    } catch {
      toast("Görsel okunamadı", "info");
    }
  };

  return (
    <Panel
      id="bilgiler"
      icon={Building2}
      title="Şirket bilgileri"
      note="Raporların, e-postaların ve sürüm notlarının başında bunlar yazar. Yazdıkça yukarıdaki logo da değişir."
    >
      <Row label="Logo" hint="Kare görseller en iyisi · en fazla 5 MB">
        <input
          ref={file}
          id={LOGO_INPUT_ID}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => file.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void pick(e.dataTransfer.files?.[0]);
          }}
          aria-label="Logo seç"
          className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-muted ring-1 ring-border transition-shadow hover:ring-primary/50"
        >
          {v.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={v.logo} alt="" className="size-full object-contain" />
          ) : (
            <GunceMark size={30} />
          )}
        </button>
        <Button variant="outline" size="sm" className="rounded-full" onClick={() => file.current?.click()}>
          <ImagePlus /> {v.logo ? "Değiştir" : "Logo yükle"}
        </Button>
        {v.logo && (
          <button
            type="button"
            onClick={() => d.set({ logo: null })}
            className="text-sm text-muted-foreground transition-colors hover:text-destructive"
          >
            Kaldır
          </button>
        )}
        <span className="hidden text-xs text-muted-foreground @xl:inline">ya da görseli buraya sürükle</span>
      </Row>

      <FieldGrid>
        <Field label="Şirket adı" hint="Logonun yanında ve raporlarda">
          <LineInput
            aria-label="Şirket adı"
            value={v.name}
            maxLength={80}
            onChange={(e) => d.set({ name: e.target.value })}
          />
          {!v.name.trim() && <Warn>Şirketin bir adı olmalı.</Warn>}
        </Field>
        <Field label="Slogan" hint="Adın altında yazar">
          <LineInput
            aria-label="Slogan"
            value={v.slogan}
            maxLength={90}
            placeholder="Her gün, bir iz."
            onChange={(e) => d.set({ slogan: e.target.value })}
          />
        </Field>
      </FieldGrid>

      <FieldGrid>
        <Field label="Adres" hint="Postaların ve dışa aktarımların altında" className="@2xl:h-full">
          <LineArea
            aria-label="Adres"
            rows={4}
            maxLength={240}
            value={v.address}
            onChange={(e) => d.set({ address: e.target.value })}
            className="@2xl:flex-1"
          />
        </Field>
        <Field label="İletişim" hint="Telefon, web sitesi ve genel e-posta">
          <div className="grid gap-2">
            <LineInput
              aria-label="Telefon"
              inputMode="tel"
              placeholder="0384 000 00 00"
              value={v.phone}
              onChange={(e) => d.set({ phone: e.target.value.replace(/[^\d+\s()-]/g, "") })}
            />
            <div className="grid gap-2 @md:grid-cols-2">
              <LineInput
                aria-label="Web sitesi"
                placeholder="ornek.com"
                value={v.web}
                onChange={(e) => d.set({ web: e.target.value.trim() })}
              />
              <LineInput
                aria-label="E-posta"
                type="email"
                placeholder="info@ornek.com"
                value={v.email}
                onChange={(e) => d.set({ email: e.target.value.trim() })}
              />
            </div>
          </div>
          {!isEmail(v.email) && <Warn>Bu e-posta adresi geçerli görünmüyor.</Warn>}
        </Field>
      </FieldGrid>
    </Panel>
  );
}

/* ─── Şubeler ────────────────────────────────────────────── */

const newId = () => `b-${Date.now().toString(36)}`;
const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Düzenlenen şube: yeni mi, var olan mı */
type Editing = { mode: "new" | "edit"; branch: Branch } | null;

function BranchesPanel({ users }: { users: User[] }) {
  const branches = useSettings((s) => s.branches);
  const setBranches = useSettings((s) => s.setBranches);
  const toast = useWorkspace((s) => s.toast);
  const [editing, setEditing] = useState<Editing>(null);

  const startNew = () => {
    const used = new Set(branches.map((b) => b.icon));
    setEditing({
      mode: "new",
      branch: {
        id: newId(),
        name: "",
        line: "",
        icon: BRANCH_ICONS.find((i) => !used.has(i)) ?? BRANCH_ICONS[2],
        managerId: null,
        hours: null,
      },
    });
  };

  const save = (next: Branch) => {
    const all = useSettings.getState().branches;
    const prev = all.find((x) => x.id === next.id);
    if (!prev) {
      setBranches([...all, next], [`Şube eklendi: ${next.name}`]);
      toast(`${next.icon} ${next.name} şubesi eklendi`, "success");
      return;
    }
    const d: string[] = [];
    if (prev.name !== next.name) d.push(`Şube adı: ${prev.name} → ${next.name}`);
    if (prev.line !== next.line) d.push(`${next.name} açıklaması: ${next.line || "—"}`);
    if (prev.icon !== next.icon) d.push(`${next.name} simgesi: ${prev.icon} → ${next.icon}`);
    if (prev.managerId !== next.managerId)
      d.push(`${next.name} müdürü: ${users.find((u) => u.id === next.managerId)?.name ?? "yok"}`);
    if (JSON.stringify(prev.hours) !== JSON.stringify(next.hours))
      d.push(`${next.name} saatleri: ${next.hours ? `${next.hours.start}–${next.hours.end}` : "şirketin saatleri"}`);
    if (!d.length) return;
    setBranches(
      all.map((x) => (x.id === next.id ? next : x)),
      d,
    );
    toast(`${next.name} kaydedildi`, "success");
  };

  const remove = (b: Branch) => {
    const at = branches.findIndex((x) => x.id === b.id);
    setBranches(
      branches.filter((x) => x.id !== b.id),
      [`Şube silindi: ${b.name}`],
    );
    toast(`${b.name} şubesi silindi`, "info", {
      label: "Geri al",
      run: () => {
        const cur = useSettings.getState().branches;
        if (cur.some((x) => x.id === b.id)) return;
        const next = [...cur];
        next.splice(Math.min(at, next.length), 0, b);
        useSettings.getState().setBranches(next, [`Şube geri alındı: ${b.name}`]);
      },
    });
  };

  return (
    <Panel
      id="subeler"
      icon={MapPinned}
      title="Şubeler"
      note={
        branches.length > 1
          ? `${branches.length} şube, tek ekip.`
          : "Şubelerini ekle; her birinin kendi müdürü ve saatleri olabilir."
      }
      action={
        <Button size="sm" variant="outline" className="rounded-full" onClick={startNew} aria-label="Şube ekle">
          <Plus /> <span className="hidden sm:inline">Şube ekle</span>
        </Button>
      }
    >
      <ul>
        <AnimatePresence initial={false}>
          {branches.map((b) => (
            <motion.li
              key={b.id}
              layout="position"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0, transition: { duration: 0.22 } }}
              className="border-b border-border/70 last:border-b-0"
            >
              <BranchRow
                branch={b}
                people={users.filter((u) => u.branchId === b.id)}
                users={users}
                onOpen={() => setEditing({ mode: "edit", branch: b })}
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <Sheet
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.mode === "new" ? "Yeni şube" : "Şubeyi düzenle"}
        className="lg:max-w-2xl"
      >
        {editing && (
          <BranchForm
            key={editing.branch.id}
            mode={editing.mode}
            initial={editing.branch}
            users={users}
            onCancel={() => setEditing(null)}
            onSave={(b) => {
              save(b);
              setEditing(null);
            }}
            onRemove={() => {
              remove(editing.branch);
              setEditing(null);
            }}
          />
        )}
      </Sheet>
    </Panel>
  );
}

function BranchRow({
  branch: b,
  people,
  users,
  onOpen,
}: {
  branch: Branch;
  people: User[];
  users: User[];
  onOpen: () => void;
}) {
  const work = useSettings((s) => s.work);
  const manager = users.find((u) => u.id === b.managerId);
  const hours = b.hours ? `${b.hours.start}–${b.hours.end}` : `${work.start}–${work.end}`;

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={`${b.name} şubesini düzenle`}
      className="group flex w-full flex-wrap items-center gap-x-4 gap-y-2 py-4 text-left outline-none @xl:flex-nowrap"
    >
      <motion.span
        whileHover={{ rotate: [0, -8, 8, 0], transition: { duration: 0.5 } }}
        className="grid size-12 shrink-0 place-items-center rounded-full bg-muted text-2xl transition-shadow group-focus-visible:ring-2 group-focus-visible:ring-primary"
      >
        {b.icon}
      </motion.span>
      <span className="min-w-0 flex-1 basis-40">
        <span className="block truncate font-display text-lg font-semibold tracking-tight">
          {b.name || "Adsız şube"}
        </span>
        <span className="block text-sm text-muted-foreground @xl:truncate">
          {b.line ? `${b.line} · ` : ""}
          <span className="tabular-nums">{hours}</span>
          {b.hours ? " (şubeye özel)" : ` · ${dayRange(work.days)}`}
        </span>
      </span>
      <span className="flex w-full items-center gap-4 pl-16 @xl:w-auto @xl:justify-end @xl:pl-0">
        {manager ? (
          <span className="mr-auto flex min-w-0 items-center gap-2 text-xs text-muted-foreground @xl:mr-0">
            <Avatar name={manager.name} size="xs" />
            <span className="truncate">
              Müdür <span className="font-medium text-foreground">{manager.name.split(" ")[0]}</span>
            </span>
          </span>
        ) : (
          <span className="mr-auto text-xs text-muted-foreground @xl:mr-0">Müdür seçilmedi</span>
        )}
        {people.length > 0 ? (
          <span className="flex items-center gap-2">
            <span className="hidden -space-x-2 @md:flex">
              {people.slice(0, 4).map((u) => (
                <Avatar key={u.id} name={u.name} size="sm" className="ring-2 ring-card" />
              ))}
            </span>
            <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">{people.length} kişi</span>
          </span>
        ) : (
          <span className="text-xs whitespace-nowrap text-muted-foreground">Henüz kimse yok</span>
        )}
        <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}

/** Pencerede şube formu: hiçbir şey "Kaydet"e basılana kadar değişmez */
function BranchForm({
  mode,
  initial,
  users,
  onCancel,
  onSave,
  onRemove,
}: {
  mode: "new" | "edit";
  initial: Branch;
  users: User[];
  onCancel: () => void;
  onSave: (b: Branch) => void;
  onRemove: () => void;
}) {
  const work = useSettings((s) => s.work);
  const [v, setV] = useState<Branch>(initial);
  const set = (p: Partial<Branch>) => setV((x) => ({ ...x, ...p }));
  const people = users.filter((u) => u.branchId === v.id);

  const name = v.name.trim();
  const hoursOk = !v.hours || v.hours.end > v.hours.start;
  const ready = !!name && hoursOk;
  const changed = JSON.stringify({ ...v, name }) !== JSON.stringify(initial);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    onSave({ ...v, name, line: v.line.trim() });
  };

  return (
    <form onSubmit={submit} className="@container flex flex-col">
      <div className="space-y-6 px-5 pt-1 pb-5">
        {/* Simge + ad */}
        <div className="flex items-start gap-4">
          <motion.span
            key={v.icon}
            initial={{ scale: 0.75, rotate: -10 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 18 }}
            className="grid size-16 shrink-0 place-items-center rounded-full bg-muted text-3xl"
          >
            {v.icon}
          </motion.span>
          <div className="grid min-w-0 flex-1 gap-2">
            <LineInput
              aria-label="Şube adı"
              value={v.name}
              maxLength={40}
              autoFocus={mode === "new"}
              placeholder="Şube adı, ör. Ankara"
              onChange={(e) => set({ name: e.target.value })}
            />
            <LineInput
              aria-label="Şube açıklaması"
              value={v.line}
              maxLength={60}
              placeholder="Kısa açıklama, ör. Yazılım ekibi"
              onChange={(e) => set({ line: e.target.value })}
            />
          </div>
        </div>

        <Field label="Simge" hint="Listede adın yanında durur">
          <div role="radiogroup" aria-label="Şube simgesi" className="flex flex-wrap gap-1.5">
            {BRANCH_ICONS.map((i) => {
              const on = v.icon === i;
              return (
                <motion.button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={`Simge ${i}`}
                  whileTap={{ scale: 0.85 }}
                  onClick={() => set({ icon: i })}
                  className={cn(
                    "grid size-10 place-items-center rounded-full text-xl transition-[background-color,box-shadow]",
                    on ? "bg-primary/12 ring-2 ring-primary" : "hover:bg-muted",
                  )}
                >
                  {i}
                </motion.button>
              );
            })}
          </div>
        </Field>

        <ManagerPicker branchId={v.id} users={users} value={v.managerId} onChange={(managerId) => set({ managerId })} />

        <Field
          label="Çalışma saatleri"
          hint={v.hours ? "Bu şubeye özel" : `Şirketin saatleri: ${work.start}–${work.end}, ${dayRange(work.days)}`}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Chips
              label="Şube saatleri"
              value={v.hours ? "own" : "company"}
              onChange={(m) => set({ hours: m === "own" ? { start: work.start, end: work.end } : null })}
              options={[
                { value: "company", label: "Şirketinkiyle aynı" },
                { value: "own", label: "Şubeye özel" },
              ]}
            />
            <AnimatePresence initial={false}>
              {v.hours && (
                <motion.span
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  className="flex items-center gap-2"
                >
                  <TimeSelect
                    label="Şube mesai başlangıcı"
                    value={v.hours.start}
                    onChange={(start) => set({ hours: { ...v.hours!, start } })}
                    min="05:00"
                    max="13:00"
                    className="w-28"
                  />
                  <span className="text-sm text-muted-foreground">–</span>
                  <TimeSelect
                    label="Şube mesai bitişi"
                    value={v.hours.end}
                    onChange={(end) => set({ hours: { ...v.hours!, end } })}
                    min="10:00"
                    max="23:30"
                    from={v.hours.start}
                    className="w-28"
                  />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          {!hoursOk && <Warn>Bitiş başlangıçtan sonra olmalı.</Warn>}
        </Field>

        {mode === "edit" && (
          <p className="text-xs text-muted-foreground">
            {people.length
              ? `${people.map((p) => p.name.split(" ")[0]).join(", ")} bu şubede.`
              : "Bu şubede henüz kimse yok."}
          </p>
        )}
      </div>

      {/* Alt çubuk: pencere kayarken hep görünür */}
      <div className="sticky bottom-0 flex items-center gap-2 border-t border-border/70 bg-card px-5 py-3">
        {mode === "edit" && (
          <button
            type="button"
            onClick={onRemove}
            disabled={people.length > 0}
            title={people.length ? "Önce kişileri başka bir şubeye al" : undefined}
            className="flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:pointer-events-none disabled:opacity-40"
          >
            <Trash2 className="size-3.5" />
            <span className="hidden sm:inline">Şubeyi sil</span>
          </button>
        )}
        <Button type="button" variant="ghost" className="ml-auto rounded-full" onClick={onCancel}>
          Vazgeç
        </Button>
        <Button type="submit" className="rounded-full" disabled={!ready || (mode === "edit" && !changed)}>
          {mode === "new" ? (
            <>
              <Plus /> Şubeyi ekle
            </>
          ) : (
            "Kaydet"
          )}
        </Button>
      </div>
    </form>
  );
}

/** Müdür seçimi: açılır liste yerine pencerenin içinde kişiler (taşma yok) */
function ManagerPicker({
  branchId,
  users,
  value,
  onChange,
}: {
  branchId: string;
  users: User[];
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const [q, setQ] = useState("");
  const n = norm(q.trim());
  const sorted = [...users].sort(
    (a, b) =>
      (a.branchId === branchId ? -1 : 0) - (b.branchId === branchId ? -1 : 0) || a.name.localeCompare(b.name, "tr"),
  );
  const shown = sorted.filter((u) => !n || norm(u.name).includes(n) || norm(u.title ?? "").includes(n));

  const option = (id: string | null, body: React.ReactNode, key: string) => {
    const on = value === id;
    return (
      <button
        key={key}
        type="button"
        role="radio"
        aria-checked={on}
        onClick={() => onChange(id)}
        className={cn(
          "flex min-w-0 items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
          on ? "bg-primary/10" : "hover:bg-muted",
        )}
      >
        {body}
        <span
          className={cn(
            "ml-auto grid size-5 shrink-0 place-items-center rounded-full transition-colors",
            on ? "bg-primary text-primary-foreground" : "ring-1 ring-border",
          )}
        >
          {on && <Check className="size-3" strokeWidth={3} />}
        </span>
      </button>
    );
  };

  return (
    <Field label="Şube müdürü" hint="Raporları onaylar, şubenin bugününü görür">
      {users.length > 8 && (
        <label className="mb-2 flex h-10 items-center gap-2 rounded-full bg-muted px-3.5 text-sm">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Kişi ara"
            aria-label="Müdür ara"
            className="h-full w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground/70"
          />
        </label>
      )}
      <div role="radiogroup" aria-label="Şube müdürü" className="grid gap-1 @md:grid-cols-2">
        {!n &&
          option(
            null,
            <>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                <UserX className="size-4" />
              </span>
              <span className="text-sm">Müdür yok</span>
            </>,
            "none",
          )}
        {shown.map((u) =>
          option(
            u.id,
            <>
              <Avatar name={u.name} size="sm" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{u.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {u.branchId === branchId ? "Bu şubede" : (u.title ?? "")}
                </span>
              </span>
            </>,
            u.id,
          ),
        )}
        {n && !shown.length && <p className="px-2.5 py-3 text-sm text-muted-foreground">Kimse bulunamadı.</p>}
      </div>
    </Field>
  );
}
