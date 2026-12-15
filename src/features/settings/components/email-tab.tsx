"use client";

import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff, Mail, Send } from "lucide-react";
import { useState } from "react";
import { useShell } from "@/components/shell/shell-context";
import { Button } from "@/components/ui/button";
import { useSettings, type Smtp } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { LineInput, Panel, Row, useAutosave } from "./parts";

/** E-posta: giden posta sunucusu + deneme postası (kâğıt uçak gibi uçar) */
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
    // TODO(Aşama 7): gerçek SMTP ile deneme postası
    setSent((n) => n + 1);
    toast(`Deneme postası ${v.user} adresine gönderildi`, "info");
  };

  return (
    <Panel
      id="eposta"
      icon={Mail}
      title="Giden posta"
      note="Hatırlatmalar, toplantı davetleri ve otomatik raporlar bu sunucudan çıkar."
      action={
        <Button variant="outline" size="sm" className="relative overflow-visible rounded-full" onClick={send}>
          <span className="relative grid size-4 place-items-center">
            <AnimatePresence initial={false}>
              <motion.span
                key={sent}
                className="absolute"
                initial={sent ? { scale: 0, opacity: 0 } : false}
                animate={{ scale: 1, opacity: 1, x: 0, y: 0, rotate: 0 }}
                exit={{ x: 90, y: -50, rotate: 20, opacity: 0, transition: { duration: 0.6, ease: "easeIn" } }}
                transition={{ delay: sent ? 0.45 : 0, type: "spring", stiffness: 300, damping: 20 }}
              >
                <Send className="size-4" />
              </motion.span>
            </AnimatePresence>
          </span>
          <span className="hidden sm:inline">Deneme gönder</span>
        </Button>
      }
    >
      <Row label="Sunucu" hint="SMTP adresi ve portu">
        <div className="grid w-full max-w-lg gap-2 @md:grid-cols-[1fr_6.5rem]">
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
            className="tabular-nums"
          />
        </div>
      </Row>
      <Row label="Kullanıcı adı">
        <LineInput
          aria-label="Kullanıcı adı"
          value={v.user}
          onChange={(e) => d.set({ user: e.target.value.trim() })}
          className="max-w-lg"
        />
      </Row>
      <Row label="Şifre" hint="Sunucuda şifrelenerek saklanacak; geçmişe yazılmaz">
        <div className="flex w-full max-w-lg items-center gap-2">
          <LineInput
            aria-label="Şifre"
            type={reveal ? "text" : "password"}
            value={v.pass}
            onChange={(e) => d.set({ pass: e.target.value })}
          />
          <button
            type="button"
            onClick={() => setReveal((r) => !r)}
            aria-label={reveal ? "Şifreyi gizle" : "Şifreyi göster"}
            className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Row>
      <Row label="Gönderen adı" hint="Gelen kutusunda görünen ad">
        <LineInput
          aria-label="Gönderen adı"
          value={v.from}
          onChange={(e) => d.set({ from: e.target.value })}
          className="max-w-lg"
        />
      </Row>
      <Row label="Gelen kutusunda" hint="Postalar böyle görünür">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
            {(v.from || company.name).slice(0, 1).toLocaleUpperCase("tr")}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm">
              <span className="font-semibold">{v.from || company.name}</span>{" "}
              <span className="text-muted-foreground">‹{v.user || "—"}›</span>
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {viewer.name} · Günce&apos;den deneme postası
            </p>
          </div>
        </div>
      </Row>
    </Panel>
  );
}
