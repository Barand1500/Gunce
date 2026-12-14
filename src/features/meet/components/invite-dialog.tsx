"use client";

import { Check, Copy, Mail, MessagesSquare, PhoneCall } from "lucide-react";
import { useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Avatar } from "@/components/ui/avatar";
import { Sheet } from "@/components/ui/sheet";
import { useChat } from "@/features/chat/store";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/stores/workspace";
import { getEngine } from "../engine";
import { useMeetStore } from "../store";

/** Davet: uygulama içi çağrı · sohbete bağlantı · e-posta · bağlantıyı kopyala */
export function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { users } = useShell();
  const room = useMeetStore((s) => s.room);
  const me = useMeetStore((s) => s.me);
  const demo = useMeetStore((s) => s.demo);
  const toast = useWorkspace((s) => s.toast);
  const sendChat = useChat((s) => s.send);
  const [picked, setPicked] = useState<string[]>([]);
  const [emails, setEmails] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!room || !me) return null;

  const inRoom = new Set(room.participants.map((p) => p.userId));
  const candidates = users.filter((u) => u.id !== me.userId);
  const link = typeof window !== "undefined" ? `${window.location.origin}/toplanti?oda=${room.id}` : "";

  const call = async () => {
    if (!picked.length) return;
    setBusy(true);
    const res = await getEngine().invite(picked);
    setBusy(false);
    if (res.ok && !demo) toast(`${picked.length} kişi çağrıldı 📞`, "success");
    setPicked([]);
  };

  const toChat = () => {
    const now = new Date();
    sendChat({
      id: `meet-${now.getTime()}`,
      threadId: "g-nev",
      authorId: me.userId,
      body: `📹 "${room.title}" toplantısı sürüyor, katıl: ${link}`,
      createdAt: now.toISOString(),
      readBy: [me.userId],
    });
    toast("Nevşehir Ekibi grubuna bağlantı gönderildi", "success");
  };

  const byMail = async () => {
    const list = emails
      .split(/[\s,;]+/)
      .map((x) => x.trim())
      .filter(Boolean);
    if (!list.length) return;
    const res = await fetch("/api/meet/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId: room.id, title: room.title, emails: list, link, from: me.name }),
    }).then((r) => r.json());
    if (res.ok) {
      toast(`${res.queued} davet kuyruğa alındı · SMTP bağlanınca gönderilecek`, "info");
      setEmails("");
    } else toast(res.error ?? "E-posta adreslerini kontrol et", "info");
  };

  const copy = async () => {
    await navigator.clipboard?.writeText(link).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Toplantıya davet et" className="lg:max-w-lg">
      <div className="space-y-5 px-5 pb-6">
        <section>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Kişileri çağır — ekranlarına çağrı düşer</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {candidates.map((u) => {
              const on = picked.includes(u.id);
              const here = inRoom.has(u.id);
              return (
                <button
                  key={u.id}
                  disabled={here}
                  onClick={() => setPicked((p) => (on ? p.filter((x) => x !== u.id) : [...p, u.id]))}
                  className={cn("flex flex-col items-center gap-1.5 rounded-2xl p-2 text-[11px] transition-colors disabled:opacity-40", on ? "bg-primary/10" : "hover:bg-muted")}
                >
                  <span className="relative">
                    <Avatar name={u.name} size="md" className={cn(on && "ring-2 ring-primary ring-offset-2 ring-offset-card")} />
                    {on && (
                      <span className="absolute -right-1 -bottom-1 grid size-4.5 place-items-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3" />
                      </span>
                    )}
                  </span>
                  <span className="w-full truncate text-center">{here ? "Odada" : u.name.split(" ")[0]}</span>
                </button>
              );
            })}
          </div>
          <button
            onClick={call}
            disabled={!picked.length || busy}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-success text-sm font-semibold text-white shadow-soft transition-opacity disabled:opacity-40"
          >
            <PhoneCall className="size-4" /> {picked.length ? `${picked.length} kişiyi çağır` : "Kişi seç"}
          </button>
        </section>

        <div className="grid gap-2 sm:grid-cols-2">
          <button onClick={toChat} className="flex h-11 items-center justify-center gap-2 rounded-full border border-border text-sm font-medium hover:bg-muted">
            <MessagesSquare className="size-4 text-primary" /> Sohbete bağlantı gönder
          </button>
          <button onClick={copy} className="flex h-11 items-center justify-center gap-2 rounded-full border border-border text-sm font-medium hover:bg-muted">
            {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4 text-primary" />} {copied ? "Kopyalandı" : "Bağlantıyı kopyala"}
          </button>
        </div>

        <section>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Mail className="size-3.5" /> E-posta ile davet
          </p>
          <div className="flex gap-2">
            <input
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder="ornek@firma.com, ikinci@firma.com"
              className="h-11 min-w-0 flex-1 rounded-full border border-border bg-background px-4 text-sm outline-none focus:border-primary/60"
            />
            <button onClick={byMail} disabled={!emails.trim()} className="h-11 rounded-full bg-foreground px-5 text-sm font-medium text-background disabled:opacity-40">
              Gönder
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">SMTP henüz bağlı değil: davetler kuyruğa alınır, Ayarlar › E-posta bağlanınca gönderilir.</p>
        </section>
      </div>
    </Sheet>
  );
}
