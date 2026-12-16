"use client";

import { motion } from "motion/react";
import {
  History,
  ArrowLeft,
  CalendarCheck,
  Clock,
  Flame,
  Footprints,
  HandHeart,
  MessageCircle,
  Pencil,
  Trophy,
  UserMinus,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { isAssigned } from "@/features/tasks/assignees";
import { useModule, useShell } from "@/components/shell/shell-context";
import { ViewAsButton } from "@/components/shell/view-as";
import { Sheet } from "@/components/ui/sheet";
import { useMergedProjects, useMergedTasks, useWorkspace } from "@/stores/workspace";
import { MemberForm } from "./member-form";
import { AuditMini } from "@/features/audit/components/audit-mini";
import { ThanksButton, ThanksList, ThanksTarget } from "@/features/thanks/components";
import { SCREENS } from "@/components/shell/nav";
import { Avatar } from "@/components/ui/avatar";
import { Badge, ColorDot } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { AT } from "@/features/live/use-live";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MemberData } from "@/server/repo";
import { heatFacts, HourHeat, Legend, peakOf, YearHeat } from "./heatmap";

const ROLE = { OWNER: "Patron", MANAGER: "Şube Müdürü", EMPLOYEE: "Çalışan" } as const;

function Stat({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: typeof Flame;
  label: string;
  value: string | number;
  accent?: boolean;
}) {
  return (
    // Kutu yok: kartın içinde ince çizgilerle ayrılmış sütunlar
    <div className="min-w-0 border-border/70 max-lg:even:border-l max-lg:even:pl-4 lg:not-first:border-l lg:not-first:pl-5">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className={cn("size-3.5", accent ? "text-primary" : "text-muted-foreground")} />
        {label}
      </p>
      <p className={cn("mt-1 font-display text-2xl font-semibold tracking-tight", accent && "text-primary")}>{value}</p>
    </div>
  );
}

function Fact({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0 not-first:border-l not-first:border-border/70 not-first:pl-3 sm:not-first:pl-4">
      <p className="truncate text-sm font-semibold capitalize">
        {value}
        {sub && <span className="ml-1 text-xs font-normal text-muted-foreground">· {sub}</span>}
      </p>
      <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

/** Kişi profili — Günce izi (yıllık takvim) ve verimli saatler. */
export function MemberView({ data }: { data: MemberData }) {
  const { heat, presence, limited } = data;
  const { viewer } = useShell();
  const thanksOn = useModule("tesekkur");
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const patch = useWorkspace((s) => s.memberPatches[data.user.id]);
  const added = useWorkspace((s) => s.addedMembers);
  const updateMember = useWorkspace((s) => s.updateMember);
  const removeMember = useWorkspace((s) => s.removeMember);
  const restoreMember = useWorkspace((s) => s.restoreMember);
  const toast = useWorkspace((s) => s.toast);
  const user = { ...data.user, ...patch };
  // Patron herkesi, şube müdürü çalışanları yönetir; kimse kendini çıkaramaz
  const canManage =
    viewer.id !== user.id && (viewer.role === "OWNER" || (viewer.role === "MANAGER" && user.role === "EMPLOYEE"));
  // İstemcide atanan görevler ve eklenen projeler de dahil
  const tasks = useMergedTasks(data.tasks).filter((t) => isAssigned(t, user.id));
  const projects = useMergedProjects(data.projects, (p) => p).filter((p) => p.memberIds.includes(user.id));
  const open = tasks.filter((t) => t.status !== "DONE").length;
  const done = tasks.filter((t) => t.status === "DONE").length;
  const takenEmails = [...data.users, ...added]
    .filter((u) => u.id !== user.id)
    .map((u) => u.email.toLocaleLowerCase("tr"));

  const remove = () => {
    removeMember(user.id);
    toast(`${user.name} ekipten çıkarıldı`, "info", { label: "Geri al", run: () => restoreMember(user.id) });
    router.push("/ekip");
  };
  // Kapsam dışı profilde iz verisi gelmez (boş): hesaplanmaz
  const facts = heat.days.length ? heatFacts(heat.days) : { bestMonth: "—", bestTotal: 0, busiestDay: "—", avg: "0" };

  return (
    <div className="space-y-5 lg:space-y-6">
      <Link
        href="/ekip"
        className="inline-flex items-center gap-1.5 pt-2 text-sm text-muted-foreground hover:text-foreground lg:pt-0"
      >
        <ArrowLeft className="size-4" /> Ekip
      </Link>

      {/* Kimlik */}
      <Card className="relative overflow-hidden p-5 lg:p-7">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-40 [mask-image:linear-gradient(to_bottom,black_35%,transparent)] opacity-90"
          style={{
            background:
              "linear-gradient(120deg, color-mix(in srgb, var(--sunset-1) 35%, transparent), color-mix(in srgb, var(--sunset-3) 25%, transparent))",
          }}
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end">
          <motion.div
            initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 18 }}
          >
            <ThanksTarget userId={user.id}>
              <Avatar name={user.name} size="2xl" className="shadow-soft ring-4 ring-card" />
            </ThanksTarget>
          </motion.div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-semibold tracking-tight">{user.name}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {user.title} · {ROLE[user.role]}
            </p>
            {presence && (
              <p className="mt-2 flex items-center gap-1.5 text-sm">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    presence.status === "OFFLINE"
                      ? "bg-muted-foreground/40"
                      : presence.status === "IDLE"
                        ? "bg-warning"
                        : "bg-success",
                  )}
                />
                {presence.status === "OFFLINE" ? (
                  <span className="text-muted-foreground" suppressHydrationWarning>
                    Son görülme {relativeTime(presence.since, data.now)}
                  </span>
                ) : (
                  <span>
                    {presence.detail ? (
                      <>
                        Şu an {AT[presence.screen]} <span className="text-muted-foreground">· {presence.detail}</span>
                      </>
                    ) : presence.screen === "mola" ? (
                      "Mola odasında ☕"
                    ) : presence.status === "IDLE" ? (
                      "Uzakta"
                    ) : (
                      "Çevrimiçi"
                    )}
                  </span>
                )}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 lg:self-start">
            {canManage && (
              <>
                <button
                  onClick={() => setEditing(true)}
                  aria-label="Düzenle"
                  title="Düzenle"
                  className="grid size-10 place-items-center rounded-full border border-border bg-card/80 text-muted-foreground backdrop-blur transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  <Pencil className="size-4" />
                </button>
                {confirmRemove ? (
                  <span className="flex h-10 items-center gap-1 rounded-xl border border-destructive/30 bg-destructive/10 pr-1 pl-3 text-sm">
                    <span className="text-destructive">Çıkarılsın mı?</span>
                    <button
                      onClick={() => setConfirmRemove(false)}
                      className="h-8 rounded-lg px-2.5 text-muted-foreground hover:text-foreground"
                    >
                      Vazgeç
                    </button>
                    <button
                      onClick={remove}
                      className="h-8 rounded-lg bg-destructive px-2.5 font-medium text-destructive-foreground"
                    >
                      Evet
                    </button>
                  </span>
                ) : (
                  <button
                    onClick={() => setConfirmRemove(true)}
                    aria-label="Ekipten çıkar"
                    title="Ekipten çıkar"
                    className="grid size-10 place-items-center rounded-full border border-border bg-card/80 text-muted-foreground backdrop-blur transition-colors hover:border-destructive/40 hover:text-destructive"
                  >
                    <UserMinus className="size-4" />
                  </button>
                )}
              </>
            )}
            <ViewAsButton user={user} />
            {viewer.id !== user.id && <ThanksButton to={user} variant="icon" />}
            <Link
              href={`/sohbet?k=dm-${user.id}`}
              className="flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)]"
              style={{ background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" }}
            >
              <MessageCircle className="size-4" /> Mesaj
            </Link>
          </div>
        </div>
        {!limited && (
          <div className="relative mt-6 grid grid-cols-2 gap-y-4 border-t border-border/70 pt-5 lg:grid-cols-4">
            <Stat icon={Flame} label="Günlük seri" value={`${heat.streak} gün`} accent />
            <Stat icon={Trophy} label="En uzun seri" value={`${heat.longest} gün`} />
            <Stat icon={Footprints} label="Son 6 ayda iz" value={heat.total} />
            <Stat icon={CalendarCheck} label="Aktif gün" value={heat.active} />
          </div>
        )}
      </Card>

      {!limited && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <CardHeader
              title="Günce izi"
              icon={Footprints}
              action={<span className="text-xs text-muted-foreground">Son 6 ay</span>}
            />
            <div className="px-5 pb-5">
              <YearHeat days={heat.days} mobileMonths={3} />
              <div className="mt-5 grid grid-cols-3 border-t border-border/70 pt-4">
                <Fact
                  label="En iyi ay"
                  value={heat.total ? facts.bestMonth : "—"}
                  sub={heat.total ? `${facts.bestTotal} iz` : undefined}
                />
                <Fact label="En yoğun gün" value={heat.total ? facts.busiestDay : "—"} />
                <Fact label="Aktif gün ortalaması" value={`${facts.avg} iz`} />
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  Her kare bir gün: girilen rapor ve tamamlanan görevler. Ay adının yanında o ayın toplamı.
                </p>
                <Legend />
              </div>
            </div>
          </Card>
          <Card className="lg:col-span-4">
            <CardHeader title="Verimli saatler" icon={Clock} />
            <div className="px-5 pb-5">
              <p className="mb-4 text-sm">
                {heat.total ? (
                  <>
                    En çok iş <span className="font-semibold text-primary">{peakOf(heat.hours)}</span> kapanıyor.
                  </>
                ) : (
                  <span className="text-muted-foreground">Henüz yeterli iz yok; ilk raporlar geldikçe dolacak.</span>
                )}
              </p>
              <HourHeat hours={heat.hours} />
              <p className="mt-3 text-xs text-muted-foreground">Rapor ve görev kapanış saatlerinden hesaplanır.</p>
            </div>
          </Card>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {limited ? (
          <Card className="lg:col-span-12">
            <CardHeader title="Ortak projeler" icon={SCREENS.projeler.icon} />
            <div className="flex flex-wrap gap-2 px-5 pb-5">
              {projects.map((p) => (
                <Link
                  key={p.id}
                  href={`/projeler/${p.id}`}
                  className="flex h-8 items-center gap-2 rounded-full border border-border px-3 text-xs font-medium transition-colors hover:bg-muted"
                >
                  <ColorDot color={p.color} custom={p.customColor} /> {p.name}
                </Link>
              ))}
              {!projects.length && (
                <p className="text-sm text-muted-foreground">
                  Birlikte çalıştığınız bir proje yok. Bir mesaj atmaya ne dersin?
                </p>
              )}
            </div>
          </Card>
        ) : (
          <>
            <Card className="lg:col-span-7">
              <CardHeader title="Son raporlar" icon={CalendarCheck} />
              <ul className="divide-y divide-border px-5 pb-3">
                {data.reports.map((r) => (
                  <li key={r.id} className="py-3.5">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span suppressHydrationWarning>{relativeTime(r.createdAt, data.now)}</span>
                      {r.status === "APPROVED" && <Badge tone="success">Onaylandı</Badge>}
                      {r.status === "SUBMITTED" && <Badge tone="primary">Bekliyor</Badge>}
                      {r.status === "CHANGES_REQUESTED" && <Badge tone="danger">Düzeltme</Badge>}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm">{r.content}</p>
                  </li>
                ))}
                {!data.reports.length && <li className="py-6 text-sm text-muted-foreground">Henüz rapor yok.</li>}
              </ul>
            </Card>
            <Card className="lg:col-span-5">
              <CardHeader title="Projeler ve görevler" icon={SCREENS.projeler.icon} />
              <div className="space-y-4 px-5 pb-5">
                <div className="grid grid-cols-2">
                  <div>
                    <p className="font-display text-2xl font-semibold">{open}</p>
                    <p className="text-xs text-muted-foreground">Açık görev</p>
                  </div>
                  <div className="border-l border-border/70 pl-4">
                    <p className="font-display text-2xl font-semibold text-success">{done}</p>
                    <p className="text-xs text-muted-foreground">Tamamlanan</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {projects.map((p) => (
                    <Link
                      key={p.id}
                      href={`/projeler/${p.id}`}
                      className="flex h-8 items-center gap-2 rounded-full border border-border px-3 text-xs font-medium transition-colors hover:bg-muted"
                    >
                      <ColorDot color={p.color} custom={p.customColor} /> {p.name}
                    </Link>
                  ))}
                </div>
              </div>
            </Card>
          </>
        )}

        {/* Teşekkür notları (modül kapalıysa yok) */}
        {thanksOn && (
          <Card className="lg:col-span-12">
            <CardHeader
              title="Teşekkürler"
              icon={HandHeart}
              action={viewer.id !== user.id ? <ThanksButton to={user} variant="soft" /> : undefined}
            />
            <ThanksList user={user} />
          </Card>
        )}

        {/* İşlem geçmişinden: bu kişinin yaptıkları ve kişi kaydındaki değişiklikler (işlem geçmişi patrona özel) */}
        {viewer.role === "OWNER" && (
          <Card className="lg:col-span-12">
            <CardHeader title="Son değişiklikler" icon={History} />
            <AuditMini
              ids={[user.id]}
              actorId={user.id}
              now={data.now}
              className="px-5 pb-5"
              empty="Bu kişiyle ilgili kayıtlı değişiklik yok."
            />
          </Card>
        )}
      </div>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Kişiyi düzenle">
        {editing && (
          <MemberForm
            initial={user}
            takenEmails={takenEmails}
            submitLabel="Kaydet"
            onCancel={() => setEditing(false)}
            onSubmit={(d) => {
              updateMember(user.id, d);
              setEditing(false);
              toast("Bilgiler güncellendi");
            }}
          />
        )}
      </Sheet>
    </div>
  );
}
