"use client";

import { useId, useState } from "react";
import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type FieldProps = Omit<React.ComponentProps<"input">, "placeholder"> & {
  label: string;
  icon?: LucideIcon;
  error?: string;
};

/**
 * Yüzen etiketli alan: etiket alanın içinde durur, yazmaya başlayınca yukarı kayar.
 * Ayrı açıklama metnine gerek bırakmaz.
 */
export function Field({ label, icon: Icon, error, type = "text", className, id, ...props }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [reveal, setReveal] = useState(false);
  const isPassword = type === "password";

  return (
    <div className={cn("space-y-1.5", className)}>
      <div
        className={cn(
          "group relative flex h-14 items-center rounded-xl border bg-card/70 transition-[border-color,box-shadow,background-color] duration-200",
          "focus-within:border-primary focus-within:bg-card focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_14%,transparent)]",
          error ? "border-destructive" : "border-input hover:border-muted-foreground/40",
        )}
      >
        {Icon && (
          <Icon className="ml-4 size-[18px] shrink-0 text-muted-foreground transition-colors group-focus-within:text-primary" />
        )}
        <div className="relative h-full flex-1">
          <input
            id={inputId}
            type={isPassword && reveal ? "text" : type}
            placeholder=" "
            aria-invalid={!!error}
            className={cn(
              "peer h-full w-full bg-transparent pt-5 pb-1.5 text-[0.95rem] text-foreground outline-none",
              Icon ? "pl-3" : "pl-4",
              isPassword ? "pr-2" : "pr-4",
            )}
            {...props}
          />
          <label
            htmlFor={inputId}
            className={cn(
              "pointer-events-none absolute top-1/2 -translate-y-1/2 text-[0.95rem] text-muted-foreground transition-all duration-200",
              Icon ? "left-3" : "left-4",
              "peer-focus:top-[1.05rem] peer-focus:text-[0.7rem] peer-focus:font-medium peer-focus:tracking-wide peer-focus:text-primary",
              "peer-[:not(:placeholder-shown)]:top-[1.05rem] peer-[:not(:placeholder-shown)]:text-[0.7rem] peer-[:not(:placeholder-shown)]:font-medium peer-[:not(:placeholder-shown)]:tracking-wide",
            )}
          >
            {label}
          </label>
        </div>
        {isPassword && (
          <button
            type="button"
            onClick={() => setReveal((v) => !v)}
            className="mr-2 grid size-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label={reveal ? "Şifreyi gizle" : "Şifreyi göster"}
          >
            {reveal ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        )}
      </div>
      {error && <p className="pl-1 text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}
