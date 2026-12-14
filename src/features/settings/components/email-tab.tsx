"use client";

import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff, Send } from "lucide-react";
import { useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { useSettings, type Smtp } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { LineInput, Row, Section, useAutosave } from "./parts";

/** E-posta: SMTP alanları + test postasının zarfı */
export function EmailTab() {
  const toast = useWorkspace((s) => s.toast);
  const smtp = useSettings((s) => s.smtp);
  const company = useSettings((s) => s.company);
  const save = useSettings((s) => s.setSmtp);
  const { viewer } = useShell();
  const d = useAutosave<Smtp>(smtp, save, { delay: 900, valid: (s) => !!s.host.trim() && !!s.port });
  const v = d.value;
  const [reveal, setReveal] = useState(false);
  const [sent, setSent] = useState(0);

  const send = () => {
    setSent((n) => n + 1);
    toast(`Test e-postası ${v.user} adresine gönderildi`, "info");
  };

  return (
    <Section
      num="4.1"
      title="Giden posta"
      note="Hatırlatmalar, toplantı davetleri ve otomatik raporlar bu sunucudan çıkar."
    >
      <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_minmax(340px,420px)] 2xl:gap-16">
        <div className="@container">
          <Row label="Sunucu" hint="SMTP adresi ve portu">
            <div className="grid w-full gap-x-6 gap-y-2 @md:grid-cols-[1fr_6rem]">
              <LineInput
                aria-label="SMTP sunucusu"
                value={v.host}
                onChange={(e) => d.set({ host: e.target.value.trim() })}
                placeholder="mail.ornek.com"
              />
              <LineInput
                aria-label="Port"
                inputMode="numeric"
                value={v.port}
                onChange={(e) => d.set({ port: e.target.value.replace(/\D/g, "").slice(0, 5) })}
                className="font-mono"
              />
            </div>
          </Row>
          <Row label="Kullanıcı adı">
            <LineInput
              aria-label="Kullanıcı adı"
              value={v.user}
              onChange={(e) => d.set({ user: e.target.value.trim() })}
            />
          </Row>
          <Row label="Şifre" hint="Sunucuda şifrelenerek saklanacak; geçmişe yazılmaz">
            <div className="flex w-full items-center gap-2">
              <LineInput
                aria-label="Şifre"
                type={reveal ? "text" : "password"}
                value={v.pass}
                onChange={(e) => d.set({ pass: e.target.value })}
                className="font-mono"
              />
              <button
                onClick={() => setReveal((r) => !r)}
                aria-label={reveal ? "Şifreyi gizle" : "Şifreyi göster"}
                className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
              >
                {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Row>
          <Row label="Gönderen adı" hint="Gelen kutusunda görünen ad">
            <LineInput aria-label="Gönderen adı" value={v.from} onChange={(e) => d.set({ from: e.target.value })} />
          </Row>
        </div>

        {/* Zarf */}
        <div className="xl:pt-2">
          <div className="mx-auto max-w-[420px] xl:sticky xl:top-28">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={sent}
                initial={sent ? { y: 40, opacity: 0, rotate: 2 } : false}
                animate={{ y: 0, opacity: 1, rotate: -1 }}
                exit={{ x: 260, y: -120, rotate: 14, opacity: 0, transition: { duration: 0.55, ease: "easeIn" } }}
                transition={{ type: "spring", stiffness: 160, damping: 20, delay: sent ? 0.35 : 0 }}
                className="relative aspect-[1.6] overflow-hidden bg-card shadow-[0_1px_0_var(--border),0_24px_50px_-24px_rgb(var(--shadow-color)/0.45)]"
              >
                {/* Kapak */}
                <svg
                  viewBox="0 0 160 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 size-full"
                  aria-hidden
                >
                  <path d="M0 0 L80 52 L160 0" className="fill-none stroke-border" strokeWidth="0.6" />
                  <path d="M0 100 L62 46 M160 100 L98 46" className="fill-none stroke-border" strokeWidth="0.4" />
                </svg>
                {/* Pul */}
                <span className="absolute top-4 right-4 grid size-12 rotate-3 place-items-center border-2 border-dashed border-primary/40 font-serif text-xs text-primary italic">
                  Günce
                </span>
                {/* Damga */}
                <span className="absolute top-6 right-20 max-w-[60%] truncate font-mono text-[9px] tracking-widest text-muted-foreground/70 uppercase">
                  {v.host || "sunucu"}:{v.port || "—"}
                </span>
                <div className="absolute inset-x-6 bottom-5 sm:inset-x-8">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">Kimden</p>
                  <p className="truncate font-serif text-lg leading-tight">
                    {v.from || company.name} <span className="text-muted-foreground italic">‹{v.user || "—"}›</span>
                  </p>
                  <p className="mt-2 font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">Kime</p>
                  <p className="truncate font-serif text-lg leading-tight">{viewer.name}</p>
                </div>
              </motion.div>
            </AnimatePresence>
            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="font-serif text-sm text-muted-foreground italic">Konu: “Günce’den deneme postası”</p>
              <button
                onClick={send}
                className="flex items-center gap-1.5 font-serif text-[1.05rem] text-primary italic underline decoration-primary/30 underline-offset-4 transition-colors hover:decoration-primary"
              >
                <Send className="size-3.5" />
                test gönder
              </button>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
