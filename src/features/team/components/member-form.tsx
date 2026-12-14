"use client";

import { useState } from "react";
import { AvatarGrid } from "@/components/avatars/avatar-picker";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Label, Segmented, TextInput } from "@/components/ui/form-bits";
import type { Role, User } from "@/server/types";

export type MemberDraft = Pick<User, "name" | "email" | "title" | "role" | "branchId" | "avatar">;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Kişi ekleme / düzenleme formu */
export function MemberForm({
  initial,
  takenEmails,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Partial<MemberDraft>;
  /** Başka kişilerin e-postaları (tekrar engellenir) */
  takenEmails: string[];
  submitLabel: string;
  onSubmit: (d: MemberDraft) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [role, setRole] = useState<Exclude<Role, "OWNER">>(initial?.role === "MANAGER" ? "MANAGER" : "EMPLOYEE");
  const [branchId, setBranchId] = useState(initial?.branchId ?? "nev");
  const [avatar, setAvatar] = useState(initial?.avatar);
  const [tried, setTried] = useState(false);

  const mail = email.trim().toLocaleLowerCase("tr");
  const errors = {
    name: name.trim().split(/\s+/).length < 2,
    email: !EMAIL.test(mail) ? "Geçerli bir e-posta yaz" : takenEmails.includes(mail) ? "Bu e-posta zaten kayıtlı" : "",
    title: !title.trim(),
  };
  const invalid = errors.name || !!errors.email || errors.title;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (invalid) return;
        onSubmit({ name: name.trim().replace(/\s+/g, " "), email: mail, title: title.trim(), role, branchId, avatar });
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

      <div>
        <Label className={tried && errors.title ? "text-destructive" : undefined}>Unvan</Label>
        <TextInput
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ör. Frontend Geliştirici"
          className={tried && errors.title ? "border-destructive" : undefined}
        />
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
          <Segmented
            value={branchId}
            onChange={setBranchId}
            options={[
              { value: "nev", label: "Nevşehir" },
              { value: "ant", label: "Antalya" },
            ]}
          />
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
