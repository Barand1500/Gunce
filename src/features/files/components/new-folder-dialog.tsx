"use client";

import { Check, FolderPlus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { GlassFolder, type ArtPreset } from "@/components/ui/glass-folder";
import { Field } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { FOLDER_ARTS } from "../upload";

/** Yeni klasör: ad + desen, canlı önizlemeyle. Her açılışta yeniden kurulur (çağıran `key` değiştirir). */
export function NewFolderDialog({
  open,
  onClose,
  taken,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  /** Var olan klasör adları (aynı ad engellenir) */
  taken: string[];
  onCreate: (name: string, art: ArtPreset) => void;
}) {
  const [name, setName] = useState("");
  const [art, setArt] = useState<ArtPreset>(FOLDER_ARTS[0].id);
  const clean = name.trim();
  const dup = taken.some((t) => t.toLocaleLowerCase("tr") === clean.toLocaleLowerCase("tr"));
  const valid = clean.length > 0 && clean.length <= 40 && !dup;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (valid) onCreate(clean, art);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Yeni klasör">
      <form onSubmit={submit} className="space-y-5 px-5 pb-6">
        <div className="grid place-items-center rounded-2xl bg-muted/40 pt-2 pb-4">
          <GlassFolder key={art} label={clean || "Yeni klasör"} meta="0 dosya" art={art} seed={7} width={230} appear={false} action="none" />
        </div>
        <Field
          label="Klasör adı"
          value={name}
          autoFocus
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          error={dup ? "Bu adda bir klasör zaten var" : undefined}
        />
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Desen</p>
          <div role="radiogroup" aria-label="Klasör deseni" className="flex flex-wrap gap-2.5">
            {FOLDER_ARTS.map((a) => {
              const on = a.id === art;
              return (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={a.label}
                  title={a.label}
                  onClick={() => setArt(a.id)}
                  className={cn(
                    "grid size-10 place-items-center rounded-full text-white ring-offset-2 ring-offset-card transition-transform hover:scale-110",
                    on && "ring-2 ring-primary",
                  )}
                  style={{ background: a.swatch }}
                >
                  {on && <Check className="size-4 drop-shadow" strokeWidth={3} />}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button type="submit" disabled={!valid}>
            <FolderPlus className="size-4" />
            Klasörü oluştur
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
