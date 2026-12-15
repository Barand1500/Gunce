"use client";

import { motion } from "motion/react";
import { FlaskConical } from "lucide-react";

/**
 * Yalnızca geliştirmede (e-posta gönderimi yokken): sunucunun ürettiği kodu gösterir,
 * dokununca kutulara yazar. Canlıda sunucu kodu hiç döndürmez, bu satır da görünmez.
 */
export function DevCodeHint({ code, onFill }: { code?: string; onFill: (code: string) => void }) {
  if (!code) return null;
  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={() => onFill(code)}
      className="flex w-full items-center gap-2 rounded-xl border border-dashed border-border px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
    >
      <FlaskConical className="size-3.5 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        Deneme modu: e-posta yerine kod burada · <span className="font-mono font-semibold tracking-widest text-foreground">{code}</span>
      </span>
      <span className="font-medium text-primary">Doldur</span>
    </motion.button>
  );
}
