"use client";

import { motion } from "motion/react";
import {
  History,
  ArrowLeft,
  CalendarCheck,
  Clock,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Flame,
  Footprints,
  HandHeart,
  Heart,
  Lightbulb,
  MessageCircle,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { isAssigned } from "@/features/tasks/assignees";
import { useModule, useShell } from "@/components/shell/shell-context";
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
import { celebrationLine, dative, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MemberData } from "@/server/repo";
import { heatFacts, HourHeat, Legend, peakOf, YearHeat } from "./heatmap";
import { CelebrationSticker } from "./celebration-sticker";
import { HandoverSheet } from "./handover-sheet";
import { MemberMenu } from "./member-menu";
import { ProfileSheet } from "./profile-sheet";

const ROLE = { OWNER: "Patron", MANAGER: "Şube Müdürü", EMPLOYEE: "Çalışan" } as const;

function Stat({
  icon: Icon,
  label,
  value,
  accent,
  wide,
}: {
  icon: typeof Flame;
  label: string;
  value: string | number;
  accent?: boolean;
  /** Dar ekranda tek başına kalmasın: iki sütuna yayılan ince bir satır olur (etiket solda, sayı sağda) */
  wide?: boolean;
}) {
  return (
    // Kutu yok: kartın içinde ince çizgilerle ayrılmış sütunlar
    <div
      className={cn(
        "min-w-0 border-border/70 lg:not-first:border-l lg:not-first:pl-5",
        wide
          ? "max-lg:col-span-2 max-lg:flex max-lg:items-center max-lg:justify-between max-lg:border-t max-lg:pt-3"
          : "max-lg:even:border-l max-lg:even:pl-4",
      )}
    >
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className={cn("size-3.5", accent ? "text-primary" : "text-muted-foreground")} />
        {label}
      </p>
      <p
        className={cn(
          "mt-1 font-display text-2xl font-semibold tracking-tight",
          wide && "max-lg:mt-0 max-lg:text-lg",
          accent && "text-primary",
        )}
      >
        {value}
      </p>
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
  const { heat, presence } = data;
  const { viewer } = useShell();
  const own = viewer.id === data.user.id;
  const searchParams = useSearchParams();
  // Profil vitrini: kendi profilinde düzenlenir; "Önizle" arkadaşlarının gördüğünü gösterir
  const [prefs, setPrefs] = useState(data.prefs);
  const [editingProfile, setEditingProfile] = useState(own && !!data.prefs && searchParams.get("profil") === "1");
  const [preview, setPreview] = useState(false);
  const asFriend = own && preview && !!prefs;
  const limited = data.limited || asFriend;
  const show = asFriend ? prefs!.show : data.show;
  const bio = own && prefs ? prefs.bio : data.bio;
  const tags = own && prefs ? prefs.tags : data.tags;
  // Kutlamalar sunucuda, kişinin açtıklarından hesaplanır (yıl hiç gelmez)
  const today = data.celebrations.filter((c) => c.inDays === 0);
  // Avatarın köşesindeki küçük çıkartma: bugünkü kutlama, yoksa bu hafta yaklaşan
  const sticker = today[0] ?? data.celebrations.find((c) => c.inDays > 0);
  const thanksOn = useModule("tesekkur");
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const patch = useWorkspace((s) => s.memberPatches[data.user.id]);
  const added = useWorkspace((s) => s.addedMembers);
  const updateMember = useWorkspace((s) => s.updateMember);
  const handOver = useWorkspace((s) => s.handOver);
  const [leaving, setLeaving] = useState(false);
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

  // Ekipten çıkarma: önce devir penceresi (açık görevler ve süren projeler sahipsiz kalmasın)
  const openTasks = tasks.filter((t) => t.status !== "DONE");
  const liveProjects = projects.filter((p) => p.status !== "DONE");
  const first = user.name.split(" ")[0];
  const sharedProjects = show.projects && projects.length > 0;
  const sharedThanks = thanksOn && show.thanks;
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

      {asFriend && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-primary/10 px-4 py-2.5 text-sm text-primary"
        >
          <Eye className="size-4" />
          <span className="flex-1">Ekip arkadaşların profilini böyle görüyor.</span>
          <button type="button" onClick={() => setPreview(false)} className="font-medium hover:underline">
            Önizlemeyi kapat
          </button>
        </motion.div>
      )}

      {today.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-4 py-2.5 text-sm"
          style={{
            background:
              "linear-gradient(110deg, color-mix(in srgb, var(--sunset-1) 16%, transparent), color-mix(in srgb, var(--sunset-3) 12%, transparent))",
          }}
        >
          <span className="flex-1">
            {today.map((c, i) => (
              <span key={c.kind}>
                {i > 0 && <span className="text-muted-foreground"> · </span>}
                <motion.span
                  className="mr-1.5 inline-block"
                  aria-hidden
                  animate={{ rotate: [0, -14, 10, 0] }}
                  transition={{ duration: 0.9, delay: 0.3 + i * 0.2 }}
                >
                  {c.kind === "birthday" ? "🎂" : "🎉"}
                </motion.span>
                {own
                  ? c.kind === "birthday"
                    ? "İyi ki doğdun! Ekip bugün seni kutluyor."
                    : `Günce'deki ${c.years}. yılın kutlu olsun!`
                  : celebrationLine(c, first)}
              </span>
            ))}
          </span>
          {!own && (
            <Link href={`/sohbet?k=dm-${user.id}`} className="font-medium text-primary hover:underline">
              Kutla
            </Link>
          )}
        </motion.div>
      )}

      {/* Kimlik: avatar, ad, unvan, tek durum satırı ve kendi cümlesi. Etiketler ve sayılar aşağıda */}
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
            className="relative self-start lg:self-auto"
          >
            <ThanksTarget userId={user.id}>
              <Avatar name={user.name} size="2xl" className="shadow-soft ring-4 ring-card" />
            </ThanksTarget>
            {sticker && <CelebrationSticker c={sticker} own={own} first={first} />}
          </motion.div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-semibold tracking-tight">{user.name}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {user.title} · {ROLE[user.role]}
            </p>
            {presence && (
              <p className="mt-1.5 flex items-center gap-1.5 text-sm">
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
                  <span className="min-w-0 truncate">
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
            {bio ? (
              // Kendi cümlesi: başlığın tek serif dokunuşu, bir alıntı gibi
              <p className="mt-3 max-w-xl font-serif text-lg leading-snug text-foreground/85 italic">“{bio}”</p>
            ) : (
              own &&
              prefs &&
              !asFriend && (
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  className="mt-3 text-sm font-medium text-primary hover:underline"
                >
                  + Kendini bir cümleyle anlat
                </button>
              )
            )}
          </div>
          <div className="flex items-center gap-2 lg:self-start">
            {own && prefs ? (
              <>
                <button
                  type="button"
                  onClick={() => setPreview((v) => !v)}
                  aria-pressed={preview}
                  aria-label="Önizle"
                  title={preview ? "Kendi görünümüne dön" : "Arkadaşlarının gördüğü gibi bak"}
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-full border transition-colors",
                    preview
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border bg-card/80 text-muted-foreground backdrop-blur hover:text-foreground",
                  )}
                >
                  {preview ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  className="flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)]"
                  style={{ background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" }}
                >
                  <SlidersHorizontal className="size-4" /> Profilin
                </button>
              </>
            ) : (
              !own && (
                <>
                  <ThanksButton to={user} variant="icon" />
                  <MemberMenu
                    user={user}
                    phone={show.phone ? user.phone : undefined}
                    canManage={canManage}
                    onEdit={() => setEditing(true)}
                    onRemove={() => setLeaving(true)}
                  />
                  <Link
                    href={`/sohbet?k=dm-${user.id}`}
                    className="flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium text-brand-foreground shadow-[0_8px_20px_-8px_var(--primary)]"
                    style={{ background: "linear-gradient(135deg, var(--sunset-2), var(--sunset-1))" }}
                  >
                    <MessageCircle className="size-4" /> Mesaj
                  </Link>
                </>
              )
            )}
          </div>
        </div>
        {(!limited || show.iz) && (
          <div className="relative mt-6 grid grid-cols-2 gap-y-4 border-t border-border/70 pt-5 lg:grid-cols-5">
            <Stat icon={Flame} label="Günlük seri" value={`${heat.streak} gün`} accent />
            <Stat icon={Trophy} label="En uzun seri" value={`${heat.longest} gün`} />
            <Stat icon={Footprints} label="Son 6 ayda iz" value={heat.total} />
            <Stat icon={CalendarCheck} label="Aktif gün" value={heat.active} />
            <Stat icon={Heart} label="Aldığı beğeni" value={data.likes} wide />
          </div>
        )}
        {(tags.length > 0 || (own && prefs && !asFriend)) && (
          <div className="relative mt-5 flex flex-wrap items-center gap-x-1.5 gap-y-2 border-t border-border/70 pt-4">
            <span className="mr-1.5 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <Lightbulb className="size-4 text-primary" aria-hidden />
              Bana sorabilirsin
            </span>
            {tags.map((t) => (
              <Link
                key={t}
                href={`/ekip?q=${encodeURIComponent(t)}`}
                title={`Ekipte ${t} bilen herkes`}
                className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/15"
              >
                {t}
              </Link>
            ))}
            {!tags.length && (
              <button
                type="button"
                onClick={() => setEditingProfile(true)}
                className="text-sm font-medium text-primary hover:underline"
              >
                + Bildiğin birkaç konuyu ekle
              </button>
            )}
          </div>
        )}
      </Card>

      {(!limited || show.iz) && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className={limited ? "lg:col-span-12" : "lg:col-span-8"}>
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
          {!limited && (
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
          )}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {limited ? (
          sharedProjects ? (
            <Card className="lg:col-span-12">
              <CardHeader title={asFriend ? "Projelerin" : "Ortak projeler"} icon={SCREENS.projeler.icon} />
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
              </div>
            </Card>
          ) : (
            !show.iz &&
            !sharedThanks && (
              <Card className="flex flex-col items-center px-6 py-10 text-center lg:col-span-12">
                <span className="text-3xl" aria-hidden>
                  🌱
                </span>
                <p className="mt-3 font-display text-lg font-semibold tracking-tight">
                  {asFriend ? "Profilin şu an sade" : `${first} profilini sade tutuyor`}
                </p>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  {asFriend
                    ? "Arkadaşların yalnızca adını, unvanını ve durumunu görüyor. Dilersen Profilin'den birkaç şey aç."
                    : "Burada paylaştığı bir şey yok ama bir merhaba her zaman iyi gelir."}
                </p>
                {!asFriend && (
                  <Link
                    href={`/sohbet?k=dm-${user.id}`}
                    className="mt-4 flex h-9 items-center gap-2 rounded-full bg-primary/10 px-4 text-sm font-medium text-primary hover:bg-primary/15"
                  >
                    <MessageCircle className="size-4" /> {dative(first)} yaz
                  </Link>
                )}
              </Card>
            )
          )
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
        {sharedThanks && (
          <Card className="lg:col-span-12">
            <CardHeader
              title="Teşekkürler"
              icon={HandHeart}
              action={!own ? <ThanksButton to={user} variant="soft" /> : undefined}
            />
            <ThanksList user={user} />
          </Card>
        )}

        {/* İşlem geçmişinden: bu kişinin yaptıkları ve kişi kaydındaki değişiklikler (işlem geçmişi patrona özel) */}
        {viewer.role === "OWNER" && !asFriend && (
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
      {own && prefs && (
        <ProfileSheet
          open={editingProfile}
          onClose={() => setEditingProfile(false)}
          user={user}
          prefs={prefs}
          onSaved={(p) => {
            setPrefs(p);
            router.refresh();
          }}
        />
      )}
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
      {canManage && data.handover && (
        <HandoverSheet
          open={leaving}
          onClose={() => setLeaving(false)}
          user={user}
          heirs={data.handover}
          tasks={openTasks}
          projects={liveProjects}
          now={data.now}
          onConfirm={(plan, { details, toast: text }) => {
            const undo = handOver(user.id, plan, details);
            setLeaving(false);
            toast(text, "info", { label: "Geri al", run: undo });
            router.push("/ekip");
          }}
        />
      )}
    </div>
  );
}
