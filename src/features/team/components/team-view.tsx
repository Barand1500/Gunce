"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Flame, Footprints, Sparkles, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useWorkspace } from "@/stores/workspace";
import { InviteSent } from "@/features/auth/components/invite-sent";
import { createInvite } from "@/features/auth/actions";
import { emptyDays } from "../empty-heat";
import { MemberForm, type InitialCredentials, type MemberDraft } from "./member-form";
import { Avatar } from "@/components/ui/avatar";
import { FocusBadge, FocusTag } from "@/features/focus/components";
import { Card } from "@/components/ui/card";
import type { TeamData } from "@/server/repo";
import { cn } from "@/lib/utils";
import { Legend, YearHeat } from "./heatmap";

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

  // Sunucudaki ekip + bu tarayıcıda eklenenler (düzenlemeler uygulanmış, çıkarılanlar hariç)
  const members = [
    ...data.members,
    ...added.map((u) => ({ user: u, stats: true, days: emptyDays(data.now, 84), streak: 0, total: 0, isNew: true })),
  ]
    .filter((m) => !removed.includes(m.user.id))
    .map((m) => ({ ...m, user: { ...m.user, ...patches[m.user.id] } }));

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
  const takenEmails = members.map((m) => m.user.email.toLocaleLowerCase("tr"));

  return (
    <div className="space-y-5">
      {/* Araç satırı: ekip özeti */}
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
        <Legend className="ml-auto hidden sm:flex" />
        {canManage && (
          <Button size="sm" onClick={() => setAdding(true)} className="ml-auto rounded-full sm:ml-0">
            <UserPlus className="size-4" />
            Kişi ekle
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {members.map((m, i) => {
          const p = data.presence.find((x) => x.userId === m.user.id);
          const month = thisMonth(m.days);
          const recent = m.days.reduce((a, d) => a + d.count, 0);
          return (
            <motion.div
              key={m.user.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Link href={`/ekip/${m.user.id}`} className="group block h-full">
                <Card className="flex h-full flex-col p-5 transition-[transform,box-shadow] duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_20px_40px_-18px_rgb(var(--shadow-color)/0.35)]">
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
                      <p className="flex items-center gap-1 truncate font-medium">
                        {m.user.name}
                        <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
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
                        className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
                        title="Üst üste iz bırakılan iş günü"
                      >
                        <Flame className="size-3.5" />
                        {m.streak}
                      </span>
                    )}
                  </div>

                  {m.stats ? (
                    <>
                      {/* Kısa özet */}
                      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                        <Mini value={month} label="bu ay" />
                        <Mini value={recent} label="12 hafta" />
                        <Mini value={`${m.streak}g`} label="seri" />
                      </div>

                      <div className="mt-4 flex-1">
                        <YearHeat days={m.days} compact animate={false} />
                      </div>
                    </>
                  ) : (
                    // Çalışan başkasının performans izini görmez: rehber kartı
                    <p className="mt-4 flex flex-1 items-end text-xs text-muted-foreground">
                      {p?.status === "OFFLINE"
                        ? "Şu an çevrimdışı"
                        : p?.status === "IDLE"
                          ? "Biraz uzakta"
                          : "Çevrimiçi · mesaj atabilirsin"}
                    </p>
                  )}
                </Card>
              </Link>
            </motion.div>
          );
        })}
      </div>
      <p className="text-center text-xs text-muted-foreground">
        {!data.teamStats && "İz haritaları yalnızca kendi kartında görünür. "}Her kare bir gün: girilen rapor ve
        tamamlanan görevler. Hafta sonu boş kalırsa seri bozulmaz.
      </p>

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

function Mini({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-xl bg-muted/60 py-2">
      <p className="font-display text-lg leading-none font-semibold">{value}</p>
      <p className="mt-1 text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
