"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, CalendarHeart, Flame, Footprints, Heart, Search, Sparkles, UserPlus, Users, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useWorkspace } from "@/stores/workspace";
import { useSettings } from "@/stores/settings";
import { Select } from "@/components/ui/select";
import { foldTr } from "@/features/handbook/types";
import { InviteSent } from "@/features/auth/components/invite-sent";
import { createInvite } from "@/features/auth/actions";
import { emptyDays } from "../empty-heat";
import { MemberForm, type InitialCredentials, type MemberDraft } from "./member-form";
import { Avatar } from "@/components/ui/avatar";
import { FocusBadge, FocusTag } from "@/features/focus/components";
import { Card } from "@/components/ui/card";
import type { TeamData } from "@/server/repo";
import { cn } from "@/lib/utils";
import { firstName } from "@/lib/format";
import { LEVEL_BG, levelOf } from "./heatmap";

const DOT = { ONLINE: "bg-success", IDLE: "bg-warning", OFFLINE: "bg-muted-foreground/40" } as const;
const STATUS = { ONLINE: "Çevrimiçi", IDLE: "Uzakta", OFFLINE: "Çevrimdışı" } as const;

/** Bu ayın (son günün ayı) toplam izi */
function thisMonth(days: { date: string; count: number }[]) {
  if (!days.length) return 0;
  const last = new Date(days[days.length - 1].date);
  return days
    .filter((d) => {
      const dt = new Date(d.date);
      return dt.getMonth() === last.getMonth() && dt.getFullYear() === last.getFullYear();
    })
    .reduce((a, d) => a + d.count, 0);
}

/** Ekip: herkesin kartı ve son aylardaki izi. */
export function TeamView({ data }: { data: TeamData }) {
  const { viewer } = useShell();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  // Davet gönderildi anı: kapanınca yeni kişinin sayfasına geçilir
  const [invited, setInvited] = useState<{ id: string; name: string; url: string }>();
  const added = useWorkspace((s) => s.addedMembers);
  const patches = useWorkspace((s) => s.memberPatches);
  const removed = useWorkspace((s) => s.removedMemberIds);
  const addMember = useWorkspace((s) => s.addMember);
  const toast = useWorkspace((s) => s.toast);
  const canManage = viewer.role !== "EMPLOYEE";
  const knownBranches = useSettings((s) => s.branches);
  // Profildeki "Bana sorabilirsin" etiketinden gelinirse arama dolu açılır
  const searchParams = useSearchParams();
  const [q, setQ] = useState(() => searchParams.get("q") ?? "");
  const [branch, setBranch] = useState("");

  // Sunucudaki ekip + bu tarayıcıda eklenenler (düzenlemeler uygulanmış, çıkarılanlar hariç)
  const everyone = [
    ...data.members,
    ...added.map((u) => ({ user: u, stats: true, days: emptyDays(data.now, 84), streak: 0, total: 0, likes: 0, isNew: true })),
  ]
    .filter((m) => !removed.includes(m.user.id))
    .map((m) => ({ ...m, user: { ...m.user, ...patches[m.user.id] } }));

  // Şube süzgeci: yalnızca listede gerçekten bulunan şubeler (adları Ayarlar'dan); tek şube varsa süzgeç yok
  const branchIds = [...new Set(everyone.map((m) => m.user.branchId).filter(Boolean))];
  // Sıra: önce bakanın kendi şubesi, sonra alfabetik
  const branches = branchIds
    .map((id) => {
      const k = knownBranches.find((b) => b.id === id);
      return { id, name: k?.name ?? "Şube", icon: k?.icon };
    })
    .sort((a, b) =>
      a.id === viewer.branchId ? -1 : b.id === viewer.branchId ? 1 : a.name.localeCompare(b.name, "tr"),
    );
  const activeBranch = branchIds.includes(branch) ? branch : "";
  // Özet çipleri seçili şubeyi sayar; arama yalnızca kartları süzer
  const members = activeBranch ? everyone.filter((m) => m.user.branchId === activeBranch) : everyone;
  const needle = foldTr(q.trim());
  const tagsOf = (m: (typeof members)[number]) => ("tags" in m ? m.tags : []);
  const shown = needle
    ? members.filter((m) => foldTr(`${m.user.name} ${m.user.title} ${tagsOf(m).join(" ")}`).includes(needle))
    : members;
  // Bu hafta yaklaşan kutlamalar (yalnızca açanlar; sunucu süzer)
  const upcoming = members
    .flatMap((m) =>
      ("celebrations" in m ? m.celebrations : [])
        .filter((c) => c.inDays > 0)
        .map((c) => ({ ...c, id: m.user.id, name: firstName(m.user.name) })),
    )
    .sort((a, b) => a.inDays - b.inDays);

  const online = data.presence.filter(
    (p) => p.status !== "OFFLINE" && members.some((m) => m.user.id === p.userId),
  ).length;
  const monthAll = members.reduce((a, m) => a + thisMonth(m.days), 0);
  const top = [...members].sort((a, b) => b.streak - a.streak)[0];

  const create = (d: MemberDraft, cred?: InitialCredentials) => {
    const id = `u-${Date.now().toString(36)}`;
    // Şifre tarayıcıda saklanmaz; Aşama 1'de sunucuya hash'lenerek kaydedilecek
    addMember({ ...d, id });
    setAdding(false);
    if (cred?.mode === "invite") {
      // Davet sunucuda oluşturulur (yetki kontrolü + tek kullanımlık / imzalı kod).
      // TODO(Aşama 7): link ayrıca e-postayla da gönderilecek.
      void createInvite({
        name: d.name,
        email: d.email,
        title: d.title,
        role: d.role === "MANAGER" ? "MANAGER" : "EMPLOYEE",
        branchId: d.branchId,
      }).then((res) => {
        if (res.ok) setInvited({ id, name: d.name, url: `${window.location.origin}/davet/${res.code}` });
        else toast(res.error);
      });
      return;
    }
    const first = d.name.split(" ")[0];
    toast(
      cred?.mode === "email"
        ? `${first} ekibe katıldı 🎉 Giriş bilgileri e-posta kuyruğunda`
        : `${first} ekibe katıldı 🎉 İlk şifresiyle giriş yapabilir`,
    );
    router.push(`/ekip/${id}`);
  };
  const takenEmails = everyone.map((m) => m.user.email.toLocaleLowerCase("tr"));

  return (
    <div className="space-y-4">
      {/* Üst satır: ekip özeti + kişi ekle · alt satır: arama ve şube (sonuçların hemen üstünde) */}
      <div className="flex flex-wrap items-center gap-2">
        <Chip icon={Users}>
          <b className="font-semibold text-foreground">{members.length}</b> kişi ·{" "}
          <b className="font-semibold text-success">{online}</b> çevrimiçi
        </Chip>
        {data.teamStats && (
          <Chip icon={Footprints}>
            Bu ay ekipçe <b className="font-semibold text-foreground">{monthAll}</b> iz
          </Chip>
        )}
        {data.teamStats && top && top.streak > 0 && (
          <Chip icon={Flame} accent>
            En uzun seri: <b className="font-semibold">{top.user.name.split(" ")[0]}</b> · {top.streak} gün
          </Chip>
        )}
        {upcoming.length > 0 && (
          <Chip icon={CalendarHeart}>
            Bu hafta{" "}
            {upcoming.slice(0, 2).map((c, i) => (
              <span key={c.id + c.kind}>
                {i > 0 && ", "}
                {c.kind === "birthday" ? "🎂" : "🎉"} <b className="font-semibold text-foreground">{c.name}</b>{" "}
                {c.inDays === 1 ? "yarın" : `${c.inDays} gün sonra`}
              </span>
            ))}
            {upcoming.length > 2 && ` +${upcoming.length - 2}`}
          </Chip>
        )}
        {canManage && (
          <Button size="sm" onClick={() => setAdding(true)} className="ml-auto rounded-full">
            <UserPlus className="size-4" />
            Kişi ekle
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative flex h-9 min-w-[13rem] grow basis-56 items-center sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ad, unvan ya da uzmanlık ara…"
            aria-label="Ekipte ara"
            className="h-9 w-full rounded-full border border-border bg-card pr-9 pl-10 text-sm outline-none focus:ring-2 focus:ring-ring/40"
          />
          {q && (
            <button
              type="button"
              aria-label="Aramayı temizle"
              onClick={() => setQ("")}
              className="absolute right-1.5 grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          )}
        </label>
        {branches.length > 1 &&
          (branches.length <= 4 ? (
            <div
              role="radiogroup"
              aria-label="Şube"
              className="flex h-9 max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-border bg-card p-0.5"
            >
              {[{ id: "", name: "Tüm şubeler", icon: undefined as string | undefined }, ...branches].map((b) => (
                <button
                  key={b.id || "all"}
                  type="button"
                  role="radio"
                  aria-checked={activeBranch === b.id}
                  onClick={() => setBranch(b.id)}
                  className={cn(
                    "flex h-full shrink-0 items-center gap-1.5 rounded-full px-3 text-xs whitespace-nowrap transition-colors",
                    activeBranch === b.id
                      ? "bg-foreground font-medium text-background"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {b.icon && <span aria-hidden>{b.icon}</span>}
                  {b.name}
                </button>
              ))}
            </div>
          ) : (
            <Select
              value={activeBranch}
              onChange={setBranch}
              label="Şube"
              className="min-w-44"
              options={[
                { value: "", label: "Tüm şubeler" },
                ...branches.map((b) => ({ value: b.id, label: `${b.icon ?? ""} ${b.name}`.trim() })),
              ]}
            />
          ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((m, i) => {
          const p = data.presence.find((x) => x.userId === m.user.id);
          const me = m.user.id === viewer.id;
          const bio = "bio" in m ? m.bio : "";
          // Aranan etiket öne alınır ve vurgulanır; kartta en çok üçü, gerisi "+N"
          const tags = tagsOf(m)
            .map((t) => ({ t, hit: !!needle && foldTr(t).includes(needle) }))
            .sort((a, b) => Number(b.hit) - Number(a.hit));
          const today = ("celebrations" in m ? m.celebrations : []).filter((c) => c.inDays === 0);
          return (
            <motion.div
              key={m.user.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 8) * 0.05 }}
            >
              <Link href={`/ekip/${m.user.id}`} className="group block h-full">
                <Card className="flex h-full flex-col gap-3.5 p-5 transition-[transform,box-shadow] duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_20px_40px_-18px_rgb(var(--shadow-color)/0.35)]">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar name={m.user.name} size="lg" />
                      <FocusBadge userId={m.user.id} size="md" className="-top-1 -right-1 bottom-auto" />
                      {p && (
                        <span
                          title={STATUS[p.status]}
                          className={cn(
                            "absolute right-0 bottom-0 size-3.5 rounded-full ring-[3px] ring-card",
                            DOT[p.status],
                          )}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate font-medium">
                        <span className="truncate">{m.user.name}</span>
                        {today.map((c) => (
                          <span
                            key={c.kind}
                            title={c.kind === "birthday" ? "Bugün doğum günü" : `Bugün Günce'deki ${c.years}. yılı`}
                            className="shrink-0 text-sm leading-none"
                          >
                            {c.kind === "birthday" ? "🎂" : "🎉"}
                          </span>
                        ))}
                        {me && (
                          <span className="shrink-0 rounded-full bg-muted px-1.5 py-px text-[10px] font-medium text-muted-foreground">
                            sen
                          </span>
                        )}
                        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{m.user.title}</p>
                      <FocusTag userId={m.user.id} className="mt-1" />
                    </div>
                    {"isNew" in m && (
                      <span className="flex items-center gap-1 rounded-full bg-success/12 px-2.5 py-1 text-xs font-semibold text-success">
                        <Sparkles className="size-3.5" />
                        Yeni
                      </span>
                    )}
                    {m.streak > 0 && (
                      <span
                        className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
                        title="Üst üste iz bırakılan iş günü"
                      >
                        <Flame className="size-3.5" />
                        {m.streak}
                      </span>
                    )}
                    {m.likes > 0 && (
                      <span
                        className="flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground"
                        title="Raporlarına gelen beğeni"
                      >
                        <Heart className="size-3.5" />
                        {m.likes}
                      </span>
                    )}
                  </div>

                  {bio && <p className="line-clamp-2 text-sm text-foreground/75">{bio}</p>}

                  {tags.length > 0 && (
                    <div className="-mt-1 flex flex-wrap gap-1" title="Bana sorabilirsin">
                      {tags.slice(0, 3).map(({ t, hit }) => (
                        <span
                          key={t}
                          className={cn(
                            "max-w-full truncate rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors",
                            hit ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                          )}
                        >
                          {t}
                        </span>
                      ))}
                      {tags.length > 3 && (
                        <span className="px-1 py-0.5 text-[11px] text-muted-foreground">+{tags.length - 3}</span>
                      )}
                    </div>
                  )}

                  {/* Alt satır: son 4 haftanın izi (paylaşıldıysa) ya da durum */}
                  <div className="mt-auto">
                    {m.stats ? (
                      <MiniIz days={m.days} />
                    ) : (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className={cn("size-1.5 rounded-full", DOT[p?.status ?? "OFFLINE"])} />
                        {p?.status === "OFFLINE"
                          ? "Şu an çevrimdışı"
                          : p?.status === "IDLE"
                            ? "Biraz uzakta"
                            : p
                              ? "Çevrimiçi · mesaj atabilirsin"
                              : "Profiline göz at"}
                      </p>
                    )}
                  </div>
                </Card>
              </Link>
            </motion.div>
          );
        })}
      </div>
      {!shown.length && (
        <div className="py-12 text-center">
          <p className="text-sm text-muted-foreground">
            {needle ? <>“{q.trim()}” ile eşleşen kimse yok.</> : "Bu şubede henüz kimse yok."}
          </p>
          {needle && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="mt-2 text-sm font-medium text-primary hover:underline"
            >
              Aramayı temizle
            </button>
          )}
        </div>
      )}
      {!data.teamStats && shown.length > 0 && (
        <p className="text-center text-xs text-muted-foreground">
          Herkes profilinde arkadaşlarına neyi göstereceğini kendi seçer.{" "}
          <Link href={`/ekip/${viewer.id}?profil=1`} className="font-medium text-primary hover:underline">
            Seninkini düzenle
          </Link>
        </p>
      )}

      <AnimatePresence>
        {invited && (
          <InviteSent
            name={invited.name}
            url={invited.url}
            onClose={() => {
              const id = invited.id;
              setInvited(undefined);
              router.push(`/ekip/${id}`);
            }}
          />
        )}
      </AnimatePresence>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Ekibe kişi ekle">
        {adding && (
          <MemberForm
            takenEmails={takenEmails}
            submitLabel="Ekibe ekle"
            withPassword
            onSubmit={create}
            onCancel={() => setAdding(false)}
          />
        )}
      </Sheet>
    </div>
  );
}

function Chip({ icon: Icon, accent, children }: { icon: typeof Users; accent?: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "flex h-9 items-center gap-2 rounded-full border px-3.5 text-xs",
        accent
          ? "border-primary/25 bg-primary/10 text-primary"
          : "shadow-soft border-border bg-card text-muted-foreground",
      )}
    >
      <Icon className="size-3.5" />
      <span>{children}</span>
    </span>
  );
}

/** Balondaki gün adı: son iki gün "Bugün" / "Dün", gerisi "Per, 12 Ara" */
function dayName(iso: string, i: number, n: number) {
  if (i === n - 1) return "Bugün";
  if (i === n - 2) return "Dün";
  const d = new Date(iso);
  const wd = d.toLocaleDateString("tr-TR", { weekday: "short" });
  return `${wd}, ${d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}`;
}

/** Kartın alt satırı: son 28 günün izi tek sıra kare (üzerine gelince o günün izi), altında toplam */
function MiniIz({ days }: { days: { date: string; count: number }[] }) {
  const last = days.slice(-28);
  const max = Math.max(1, ...last.map((d) => d.count));
  const total = last.reduce((a, d) => a + d.count, 0);
  // Üzerine gelinen kare: o günün adı ve iz sayısı küçük bir balonda yazar
  const [hover, setHover] = useState<number | null>(null);
  const day = hover === null ? null : last[hover];
  const n = last.length;
  return (
    <div>
      <div className="relative flex gap-[3px]" aria-hidden onPointerLeave={() => setHover(null)}>
        {last.map((d, i) => (
          <span
            key={d.date}
            onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)}
            className={cn(
              "aspect-square min-w-0 flex-1 rounded-[3px] transition-transform duration-150",
              hover === i && "scale-125 ring-2 ring-foreground/25 ring-offset-1 ring-offset-card",
            )}
            style={{ background: LEVEL_BG[levelOf(d.count, max)] }}
          />
        ))}
        <AnimatePresence>
          {day && hover !== null && (
            <motion.span
              key="iz-balon"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.14 }}
              className="pointer-events-none absolute bottom-full z-10 mb-2.5 whitespace-nowrap"
              style={{
                left: `${(((hover + 0.5) / n) * 100).toFixed(3)}%`,
                // Kenardaki karelerde balon kartın dışına taşmasın
                translate: hover < 4 ? "-12% 0" : hover > n - 5 ? "-88% 0" : "-50% 0",
              }}
            >
              <span className="block rounded-lg bg-foreground px-2.5 py-1.5 text-[11px] leading-tight text-background shadow-lg">
                <span className="opacity-70">{dayName(day.date, hover, n)}</span>
                <span className="mx-1 opacity-40">·</span>
                {day.count ? (
                  <>
                    <b className="font-semibold">{day.count}</b> iz
                  </>
                ) : (
                  "iz yok"
                )}
              </span>
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <p className="mt-2 flex justify-between text-[11px] text-muted-foreground">
        <span>Son 4 hafta</span>
        <span>
          <b className="font-semibold text-foreground">{total}</b> iz
        </span>
      </p>
    </div>
  );
}
