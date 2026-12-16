"use client";

import { motion } from "motion/react";
import { Check, Copy, Eye, EyeOff, KeyRound, Mail, RefreshCw, Send, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { AvatarGrid } from "@/components/avatars/avatar-picker";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Label, Segmented, TextInput } from "@/components/ui/form-bits";
import { Select } from "@/components/ui/select";
import { useShell } from "@/components/shell/shell-context";
import { useSettings } from "@/stores/settings";
import type { Role, User } from "@/server/types";
import { cn } from "@/lib/utils";

export type MemberDraft = Pick<User, "name" | "email" | "title" | "role" | "branchId" | "avatar">;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** İlk giriş bilgisi — yalnızca ekleme sırasında; tarayıcıda saklanmaz (Aşama 1'de sunucuda hash'lenir) */
export type InitialCredentials = { mode: "invite" | "manual" | "email"; password: string; mustChange: boolean };

/** Okunaklı rastgele şifre: karışabilecek karakterler (0/O, 1/l/I) yok */
function generatePassword() {
  const sets = ["ABCDEFGHJKMNPQRSTUVWXYZ", "abcdefghjkmnpqrstuvwxyz", "23456789", "!@#$%*?"];
  const all = sets.join("");
  const rnd = new Uint32Array(14);
  crypto.getRandomValues(rnd);
  const chars = sets.map((set, i) => set[rnd[i] % set.length]);
  for (let i = sets.length; i < 14; i++) chars.push(all[rnd[i] % all.length]);
  // Karıştır
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rnd[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function strength(p: string) {
  let n = 0;
  if (p.length >= 8) n++;
  if (p.length >= 12) n++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) n++;
  if (/\d/.test(p)) n++;
  if (/[^A-Za-z0-9]/.test(p)) n++;
  return Math.min(4, n);
}
const STRENGTH = ["Çok zayıf", "Zayıf", "Orta", "İyi", "Güçlü"];

/** Kişi ekleme / düzenleme formu */
export function MemberForm({
  initial,
  takenEmails,
  submitLabel,
  onSubmit,
  onCancel,
  withPassword,
}: {
  initial?: Partial<MemberDraft>;
  /** Başka kişilerin e-postaları (tekrar engellenir) */
  takenEmails: string[];
  submitLabel: string;
  onSubmit: (d: MemberDraft, credentials?: InitialCredentials) => void;
  onCancel: () => void;
  /** Yeni kişi eklerken ilk şifre bölümü gösterilir */
  withPassword?: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [role, setRole] = useState<Exclude<Role, "OWNER">>(initial?.role === "MANAGER" ? "MANAGER" : "EMPLOYEE");
  // Şubeler Ayarlar › Şubeler'den gelir (koda gömülü şube yok); varsayılan: ekleyenin kendi şubesi
  const branches = useSettings((s) => s.branches);
  const { viewer } = useShell();
  const [branchId, setBranchId] = useState(
    initial?.branchId ?? (branches.some((b) => b.id === viewer.branchId) ? viewer.branchId : (branches[0]?.id ?? viewer.branchId)),
  );
  const branchOptions = branches.map((b) => ({ value: b.id, label: b.name }));
  // Listede olmayan eski bir şube kaydı da görünsün (seçim kaybolmasın)
  if (branchId && !branchOptions.some((o) => o.value === branchId)) branchOptions.push({ value: branchId, label: "Diğer şube" });
  const [avatar, setAvatar] = useState(initial?.avatar);
  const [tried, setTried] = useState(false);
  // Varsayılan: davet linki — kişi kendi şifresini kendisi belirler
  const [pwMode, setPwMode] = useState<InitialCredentials["mode"]>("invite");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [mustChange, setMustChange] = useState(true);
  const [copied, setCopied] = useState(false);

  const mail = email.trim().toLocaleLowerCase("tr");
  const errors = {
    name: name.trim().split(/\s+/).length < 2,
    email: !EMAIL.test(mail) ? "Geçerli bir e-posta yaz" : takenEmails.includes(mail) ? "Bu e-posta zaten kayıtlı" : "",
    title: !title.trim(),
    password:
      !withPassword || pwMode === "invite"
        ? false
        : password.length > 0 && password.length < 8
          ? true
          : pwMode === "manual" && !password,
  };
  const invalid = errors.name || !!errors.email || errors.title || errors.password;
  const score = strength(password);

  const regenerate = () => {
    setPassword(generatePassword());
    setShowPw(true);
    setCopied(false);
  };
  const choose = (m: InitialCredentials["mode"]) => {
    setPwMode(m);
    if (m === "email" && !password) regenerate();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (invalid) return;
        const draft = {
          name: name.trim().replace(/\s+/g, " "),
          email: mail,
          title: title.trim(),
          role,
          branchId,
          avatar,
        };
        if (!withPassword) return onSubmit(draft);
        if (pwMode === "invite") return onSubmit(draft, { mode: "invite", password: "", mustChange: false });
        const pw = pwMode === "email" ? password || generatePassword() : password;
        onSubmit(draft, { mode: pwMode, password: pw, mustChange });
      }}
      className="space-y-4 px-5 pb-6"
    >
      <div className="flex items-center gap-3 rounded-2xl bg-muted/50 p-3">
        <Avatar name={name.trim() || "Yeni Kişi"} avatar={avatar} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-display font-semibold tracking-tight">{name.trim() || "Yeni kişi"}</p>
          <p className="truncate text-xs text-muted-foreground">
            {title.trim() || "Unvan"} · {role === "MANAGER" ? "Şube Müdürü" : "Çalışan"}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label className={tried && errors.name ? "text-destructive" : undefined}>
            {tried && errors.name ? "Ad ve soyad yaz" : "Ad soyad"}
          </Label>
          <TextInput
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ör. Deniz Yıldız"
            className={tried && errors.name ? "border-destructive" : undefined}
          />
        </div>
        <div>
          <Label className={tried && errors.email ? "text-destructive" : undefined}>
            {(tried && errors.email) || "E-posta"}
          </Label>
          <TextInput
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="deniz@guzelteknoloji.com"
            className={tried && errors.email ? "border-destructive" : undefined}
          />
        </div>
      </div>

      <div className={cn("grid gap-4", withPassword && "sm:grid-cols-2")}>
        <div>
          <Label className={tried && errors.title ? "text-destructive" : undefined}>Unvan</Label>
          <TextInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ör. Frontend Geliştirici"
            className={tried && errors.title ? "border-destructive" : undefined}
          />
        </div>
        {withPassword && pwMode === "invite" && (
          <div>
            <Label>Giriş</Label>
            <div className="flex h-11 items-center gap-2.5 rounded-xl border border-dashed border-primary/40 bg-primary/5 pr-1.5 pl-3.5">
              <Send className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate text-sm">Davet linki</span>
              <button
                type="button"
                onClick={() => setPwMode("manual")}
                className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Şifreyi ben vereyim
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Kişi linke tıklayıp kendi şifresini belirler.</p>
          </div>
        )}
        {withPassword && pwMode !== "invite" && (
          <div>
            <Label className={tried && errors.password ? "text-destructive" : undefined}>
              {tried && errors.password ? "En az 8 karakter" : "İlk şifre"}
            </Label>
            <div className="relative">
              <TextInput
                type={showPw ? "text" : "password"}
                value={password}
                autoComplete="new-password"
                onChange={(e) => {
                  setPassword(e.target.value);
                  setCopied(false);
                }}
                placeholder="En az 8 karakter"
                className={cn("pr-[5.5rem] font-mono", tried && errors.password && "border-destructive")}
              />
              <div className="absolute inset-y-0 right-1.5 flex items-center">
                {[
                  { label: "Rastgele oluştur", icon: RefreshCw, on: regenerate },
                  {
                    label: "Kopyala",
                    icon: copied ? Check : Copy,
                    on: () => {
                      if (!password) return;
                      void navigator.clipboard?.writeText(password);
                      setCopied(true);
                    },
                  },
                  { label: showPw ? "Gizle" : "Göster", icon: showPw ? EyeOff : Eye, on: () => setShowPw((v) => !v) },
                ].map((x) => (
                  <button
                    key={x.label}
                    type="button"
                    onClick={x.on}
                    aria-label={x.label}
                    title={x.label}
                    className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <x.icon className={cn("size-3.5", x.icon === Check && "text-success")} />
                  </button>
                ))}
              </div>
              {/* İnce güç çizgisi */}
              {password && (
                <span
                  className={cn(
                    "absolute inset-x-4 -bottom-px h-0.5 rounded-full transition-all",
                    score <= 1 ? "bg-destructive" : score === 2 ? "bg-warning" : "bg-success",
                  )}
                  style={{ right: `calc(1rem + ${(4 - score) * 20}%)` }}
                  title={STRENGTH[score]}
                />
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <OptionChip
                icon={Mail}
                on={pwMode === "email"}
                onToggle={() => choose(pwMode === "email" ? "manual" : "email")}
                hint="Giriş bilgileri kişinin e-postasına gönderilsin"
              >
                E-postala
              </OptionChip>
              <OptionChip
                icon={KeyRound}
                on={mustChange}
                onToggle={() => setMustChange((v) => !v)}
                hint="İlk girişte kendi şifresini belirlesin"
              >
                Girişte değiştirsin
              </OptionChip>
              <button
                type="button"
                onClick={() => setPwMode("invite")}
                className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-primary hover:underline"
              >
                <Send className="size-3" />
                Davet linki gönder
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Rol</Label>
          <Segmented
            value={role}
            onChange={setRole}
            options={[
              { value: "EMPLOYEE", label: "Çalışan" },
              { value: "MANAGER", label: "Şube Müdürü" },
            ]}
          />
        </div>
        <div>
          <Label>Şube</Label>
          {branchOptions.length <= 3 ? (
            <Segmented value={branchId} onChange={setBranchId} options={branchOptions} />
          ) : (
            <Select value={branchId} onChange={setBranchId} label="Şube" options={branchOptions} />
          )}
        </div>
      </div>

      <div>
        <Label>Avatar</Label>
        <div className="max-h-72 overflow-y-auto rounded-xl border border-input bg-card/70 p-3">
          <AvatarGrid value={avatar} onChange={setAvatar} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Vazgeç
        </Button>
        <Button type="submit">{submitLabel}</Button>
      </div>
    </form>
  );
}

/** Açılıp kapanan küçük seçenek kapsülü (onay kutusu yerine) */
function OptionChip({
  icon: Icon,
  on,
  onToggle,
  hint,
  children,
}: {
  icon: LucideIcon;
  on: boolean;
  onToggle: () => void;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      role="switch"
      aria-checked={on}
      title={hint}
      onClick={onToggle}
      whileTap={{ scale: 0.94 }}
      className={cn(
        "flex h-7 items-center gap-1.5 rounded-full border pr-2.5 pl-1 text-xs font-medium transition-colors",
        on
          ? "border-primary/40 bg-primary/10 text-primary"
          : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      <span
        className={cn(
          "grid size-5 place-items-center rounded-full transition-colors",
          on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
        )}
      >
        <motion.span
          key={String(on)}
          initial={{ scale: 0.4, rotate: -40 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 22 }}
        >
          {on ? <Check className="size-3" strokeWidth={3} /> : <Icon className="size-3" />}
        </motion.span>
      </span>
      {children}
    </motion.button>
  );
}
