"use client";

import { motion } from "motion/react";
import { BellRing, Building2, HardDrive, KeyRound, Mail, MailCheck, Newspaper, Server, Smile, Trash2, User } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { ease } from "@/theme/motion";
import { ProfileSection } from "./profile-section";

/*
 * ⚠️ Arayüz hazır, kaydetme Aşama 7'de gelecek (ayarlar `Setting` tablosuna yazılacak,
 * SMTP şifresi şifrelenerek saklanacak). Şu an değerler yalnızca bu ekranda tutulur.
 */

const SECTIONS = [
  { id: "profil", label: "Profil", icon: Smile },
  { id: "eposta", label: "E-posta", icon: Mail },
  { id: "hatirlatma", label: "Hatırlatmalar", icon: BellRing },
  { id: "raporlar", label: "Otomatik raporlar", icon: Newspaper },
  { id: "depolama", label: "Depolama", icon: HardDrive },
  { id: "subeler", label: "Şubeler", icon: Building2 },
];

const DAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

function Section({ id, icon: Icon, title, children }: { id: string; icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <motion.section id={id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: ease.out }} className="scroll-mt-24">
      <Card className="p-5 lg:p-6">
        <h2 className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight">
          <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
            <Icon className="size-[18px]" />
          </span>
          {title}
        </h2>
        <div className="mt-5">{children}</div>
      </Card>
    </motion.section>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border py-4 first:border-t-0 first:pt-0 last:pb-0">
      <div>
        <p className="text-sm font-medium">{title}</p>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function SettingsView() {
  const toast = useWorkspace((s) => s.toast);
  const [active, setActive] = useState("eposta");
  const [reminder, setReminder] = useState(true);
  const [time, setTime] = useState("17:30");
  const [days, setDays] = useState([0, 1, 2, 3, 4]);
  const [inApp, setInApp] = useState(true);
  const [byMail, setByMail] = useState(false);
  const [daily, setDaily] = useState(true);
  const [weekly, setWeekly] = useState(true);
  const [limits, setLimits] = useState({ file: 25, video: 100 });
  const [antalya, setAntalya] = useState(false);

  // Kaydırınca soldaki menüde aktif bölümü işaretle
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-30% 0px -60% 0px" },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  const usage = { image: 6.8, video: 9.4, file: 1.2, quota: 50 };
  const used = usage.image + usage.video + usage.file;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="pt-2 lg:pt-0">
        <h1 className="font-display text-3xl font-semibold tracking-tight lg:text-4xl">Ayarlar</h1>
        <p className="mt-1 text-sm text-muted-foreground">Yalnızca patron görür.</p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="hidden lg:block">
          <div className="sticky top-24 space-y-0.5">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={cn("relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors", active === s.id ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {active === s.id && <motion.span layoutId="set-pill" className="absolute inset-0 rounded-xl bg-card shadow-soft" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                <s.icon className={cn("relative size-4", active === s.id && "text-primary")} />
                <span className="relative">{s.label}</span>
              </a>
            ))}
          </div>
        </nav>

        <div className="space-y-5">
          <Section id="profil" icon={Smile} title="Profil ve avatar">
            <ProfileSection />
          </Section>

          <Section id="eposta" icon={Mail} title="E-posta (SMTP)">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="SMTP sunucusu" icon={Server} defaultValue="mail.guzelteknoloji.com" />
              <Field label="Port" defaultValue="465" inputMode="numeric" />
              <Field label="Kullanıcı adı" icon={User} defaultValue="gunce@guzelteknoloji.com" />
              <Field label="Şifre" type="password" icon={KeyRound} defaultValue="gizli-sifre" />
              <Field label="Gönderen adı" defaultValue="Günce" className="sm:col-span-2" />
            </div>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => toast("Test e-postası gönderildi", "info")}>
                <MailCheck />
                Test gönder
              </Button>
              <Button onClick={() => toast("E-posta ayarları kaydedildi")}>Kaydet</Button>
            </div>
          </Section>

          <Section id="hatirlatma" icon={BellRing} title="Hatırlatmalar">
            <Row title="Günlük rapor hatırlatması" hint="Raporunu girmeyenlere ekranda hatırlatma gösterilir">
              <Switch checked={reminder} onChange={setReminder} label="Günlük rapor hatırlatması" />
            </Row>
            <motion.div animate={{ opacity: reminder ? 1 : 0.4 }} className={cn(!reminder && "pointer-events-none")}>
              <Row title="Saat">
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="h-10 rounded-xl border border-input bg-card px-3 font-mono text-sm outline-none focus:border-primary"
                />
              </Row>
              <Row title="Günler">
                <div className="flex flex-wrap justify-end gap-1">
                  {DAYS.map((d, i) => {
                    const on = days.includes(i);
                    return (
                      <button
                        key={d}
                        onClick={() => setDays((cur) => (on ? cur.filter((x) => x !== i) : [...cur, i]))}
                        className={cn("size-9 rounded-full text-xs font-medium transition-colors", on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </Row>
              <Row title="Uygulama içi bildirim">
                <Switch checked={inApp} onChange={setInApp} label="Uygulama içi bildirim" />
              </Row>
              <Row title="E-posta ile de gönder">
                <Switch checked={byMail} onChange={setByMail} label="E-posta ile gönder" />
              </Row>
            </motion.div>
          </Section>

          <Section id="raporlar" icon={Newspaper} title="Otomatik raporlar">
            <Row title="Günlük özet" hint="Her akşam 19:00'da patrona e-posta">
              <Switch checked={daily} onChange={setDaily} label="Günlük özet" />
            </Row>
            <Row title="Haftalık özet" hint="Cuma 18:00 — haftanın raporları, kapanan görevler">
              <Switch checked={weekly} onChange={setWeekly} label="Haftalık özet" />
            </Row>
          </Section>

          <Section id="depolama" icon={HardDrive} title="Depolama">
            <div className="flex items-baseline justify-between">
              <p className="font-display text-3xl font-semibold tracking-tight">
                {used.toFixed(1)} <span className="text-lg text-muted-foreground">/ {usage.quota} GB</span>
              </p>
              <span className="font-mono text-sm text-muted-foreground">%{Math.round((used / usage.quota) * 100)}</span>
            </div>
            <div className="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full bg-muted">
              {[
                { v: usage.image, c: "bg-chart-1" },
                { v: usage.video, c: "bg-chart-3" },
                { v: usage.file, c: "bg-chart-2" },
              ].map((s, i) => (
                <motion.span key={i} className={cn("h-full", s.c)} initial={{ width: 0 }} animate={{ width: `${(s.v / usage.quota) * 100}%` }} transition={{ delay: 0.2 + i * 0.1, duration: 0.9, ease: ease.out }} />
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-chart-1" />Görsel <span className="font-mono text-foreground">{usage.image} GB</span></span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-chart-3" />Video <span className="font-mono text-foreground">{usage.video} GB</span></span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-chart-2" />Dosya <span className="font-mono text-foreground">{usage.file} GB</span></span>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <Field label="Dosya başına sınır (MB)" inputMode="numeric" value={String(limits.file)} onChange={(e) => setLimits((l) => ({ ...l, file: Number(e.target.value) || 0 }))} />
              <Field label="Video başına sınır (MB)" inputMode="numeric" value={String(limits.video)} onChange={(e) => setLimits((l) => ({ ...l, video: Number(e.target.value) || 0 }))} />
            </div>

            <div className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/5 p-4">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Trash2 className="size-4 text-destructive" /> Toplu temizlik
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <select className="h-11 flex-1 rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary">
                  <option>90 günden eski videolar (3,1 GB)</option>
                  <option>180 günden eski görseller (1,8 GB)</option>
                  <option>Tamamlanan projelerin ekleri (0,9 GB)</option>
                </select>
                <Button variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10" onClick={() => toast("Temizlik Aşama 7'de etkinleşecek", "info")}>
                  Temizle
                </Button>
              </div>
            </div>
          </Section>

          <Section id="subeler" icon={Building2} title="Şubeler">
            <Row title="Nevşehir" hint="Yazılım ekibi · 7 kişi">
              <span className="rounded-full bg-success/12 px-2.5 py-1 text-xs font-medium text-success">Aktif</span>
            </Row>
            <Row title="Antalya" hint="Satış modülü — şimdilik kapalı">
              <Switch checked={antalya} onChange={setAntalya} label="Antalya modülü" />
            </Row>
          </Section>
        </div>
      </div>
    </div>
  );
}
