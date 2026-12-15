"use client";

import { motion } from "motion/react";
import { Stamp } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { projectColor } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { firstName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ChatMessage, User } from "@/server/types";
import type { DecisionProject } from "../types";

const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Mesajda adı geçen proje (sürüm eki olmadan: "Kasa Pro v3" → "kasa pro") */
export function guessProject(text: string, projects: DecisionProject[]) {
  const t = norm(text);
  return projects.find((p) => {
    const core = norm(p.name.replace(/\s+v?\d+(\.\d+)*$/i, "").trim());
    return core.length >= 3 && t.includes(core);
  })?.id;
}

/**
 * "Karar olarak işaretle": mesaj alıntısı, kararın net hâli ve bağlanacağı proje.
 * Mühürlenince projenin Kararlar çizelgesine düşer.
 */
export function MarkDecisionSheet({
  open,
  onClose,
  message,
  author,
  projects,
  initialProject,
  onSeal,
}: {
  open: boolean;
  onClose: () => void;
  message?: ChatMessage;
  author?: User;
  projects: DecisionProject[];
  initialProject?: string;
  onSeal: (text: string, projectId?: string) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Karar olarak işaretle">
      {message && (
        <Body
          key={message.id}
          message={message}
          author={author}
          projects={projects}
          initialProject={initialProject}
          onSeal={onSeal}
          onClose={onClose}
        />
      )}
    </Sheet>
  );
}

function Body({
  message,
  author,
  projects,
  initialProject,
  onSeal,
  onClose,
}: {
  message: ChatMessage;
  author?: User;
  projects: DecisionProject[];
  initialProject?: string;
  onSeal: (text: string, projectId?: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(message.body.trim() || message.attachment?.name || "");
  const [projectId, setProjectId] = useState<string | undefined>(initialProject ?? guessProject(message.body, projects));
  const picked = projects.find((p) => p.id === projectId);
  const ok = text.trim().length >= 3;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onSeal(text.trim().slice(0, 400), projectId);
      }}
      // Sheet gövdesi kendi boşluğunu vermez: kenarlar burada
      className="space-y-6 px-5 pt-1 pb-6"
    >
      {/* Alıntı */}
      <figure className="flex gap-3">
        {author && <Avatar name={author.name} size="sm" className="mt-0.5" />}
        <blockquote className="min-w-0 flex-1 border-l-2 border-[var(--seal)]/60 pl-3">
          <p className="text-xs font-medium text-muted-foreground">{author ? firstName(author.name) : "Mesaj"} yazmıştı</p>
          <p className="mt-0.5 line-clamp-4 text-sm leading-relaxed">{message.body || message.attachment?.name}</p>
        </blockquote>
      </figure>

      <label className="block">
        <span className="font-display text-[0.95rem] font-semibold tracking-tight">Ne kararlaştırıldı?</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">Kısa ve net yaz; aylar sonra okuyan da anlasın.</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={400}
          autoFocus
          className="mt-2.5 w-full resize-none rounded-2xl border border-border bg-background px-4 py-3 text-sm leading-relaxed outline-none focus:border-primary/50"
        />
      </label>

      <div>
        <p className="font-display text-[0.95rem] font-semibold tracking-tight">Hangi projenin kararı?</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Chip on={!projectId} onClick={() => setProjectId(undefined)}>
            Genel
          </Chip>
          {projects.map((p) => (
            <Chip key={p.id} on={projectId === p.id} onClick={() => setProjectId(p.id)} color={projectColor(p)}>
              {p.name}
            </Chip>
          ))}
        </div>
        <p className="mt-2.5 text-xs text-muted-foreground">
          {picked
            ? `${picked.name} sayfasındaki Kararlar'a düşer; projeyi görebilen herkes görür.`
            : "Yalnızca bu konuşmada, mesajın üstünde mühürlü görünür."}
        </p>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onClose}>
          Vazgeç
        </Button>
        <motion.span whileTap={{ scale: 0.94 }}>
          <Button type="submit" disabled={!ok} className="rounded-full">
            <Stamp /> Mühürle
          </Button>
        </motion.span>
      </div>
    </form>
  );
}

function Chip({ on, onClick, color, children }: { on: boolean; onClick: () => void; color?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
        on ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {color && <span className="size-2 rounded-full" style={{ background: color }} />}
      {children}
    </button>
  );
}
