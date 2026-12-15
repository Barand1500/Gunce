"use client";

import { motion } from "motion/react";
import { IdCard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AvatarArt } from "@/components/avatars/avatar-art";
import { useAvatarId } from "@/components/avatars/avatar-registry";
import { ANIMAL_AVATARS, FORMAL_AVATARS, HUMAN_AVATARS, type AvatarSpec } from "@/components/avatars/presets";
import { ROLE_LABEL } from "@/components/shell/profile-menu";
import { useViewOnly } from "@/components/shell/view-as";
import { Segmented } from "@/components/ui/form-bits";
import { LineInput, Panel, Row, Warn, useSaveInk } from "@/features/settings/components/parts";
import { cn } from "@/lib/utils";
import type { User } from "@/server/types";
import { useProfile } from "@/stores/profile";
import { useWorkspace } from "@/stores/workspace";
import { saveProfile } from "../actions";
import { formatPhone, ROLE_SCOPE } from "../data";
import type { Identity } from "../store";

type Shelf = "insan" | "hayvan" | "resmi";
const SHELVES: Record<Shelf, AvatarSpec[]> = {
  insan: HUMAN_AVATARS,
  hayvan: ANIMAL_AVATARS,
  resmi: FORMAL_AVATARS,
};

/** Avatar rafı: büyük yüze dokununca açılır; seçim anında uygulanır ve kullanıcı kaydına yazılır */
export function FacePicker({ name }: { name: string }) {
  const current = useAvatarId(name);
  const setAvatar = useProfile((s) => s.setAvatar);
  const mark = useSaveInk((s) => s.mark);
  const router = useRouter();
  const toast = useWorkspace((s) => s.toast);
  const viewOnly = useViewOnly();
  const [shelf, setShelf] = useState<Shelf>(
    () => (Object.keys(SHELVES) as Shelf[]).find((k) => SHELVES[k].some((a) => a.id === current)) ?? "insan",
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium">
          Yüzünü seç <span className="font-normal text-muted-foreground">· ekip seni her yerde bu yüzle görür</span>
        </p>
        <Segmented
          value={shelf}
          onChange={setShelf}
          className="w-full sm:w-72"
          options={[
            { value: "insan", label: "İnsanlar" },
            { value: "hayvan", label: "Hayvanlar" },
            { value: "resmi", label: "Resmî" },
          ]}
        />
      </div>
      <div className="-mx-1 mt-3 flex scrollbar-none gap-3 overflow-x-auto px-1 pt-2 pb-2">
        {SHELVES[shelf].map((a, i) => {
          const on = a.id === current;
          return (
            <motion.button
              key={a.id}
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.02, type: "spring", stiffness: 380, damping: 26 }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                if (on || viewOnly.guard()) return;
                const prev = current;
                setAvatar(name, a.id);
                mark();
                // Kayda yaz; kabuk (menü, kenar çubuğu, ekip listesi) yeni yüzü göstersin
                void saveProfile({ avatar: a.id }).then((res) => {
                  if (res.ok) return router.refresh();
                  if (prev) setAvatar(name, prev);
                  toast(res.error, "info");
                });
              }}
              aria-label={a.name}
              aria-pressed={on}
              className="group flex shrink-0 flex-col items-center gap-1.5"
            >
              <span
                className={cn(
                  "block size-14 overflow-hidden rounded-full transition-shadow",
                  on
                    ? "ring-[3px] ring-primary ring-offset-2 ring-offset-card"
                    : "opacity-85 ring-1 ring-border group-hover:opacity-100",
                )}
              >
                <AvatarArt spec={a} className="size-full" />
              </span>
              <span className={cn("text-xs", on ? "font-semibold text-foreground" : "text-muted-foreground")}>
                {a.name}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

type Props = {
  user: User;
  city: string;
  value: Identity;
  onChange: (patch: Partial<Identity>) => void;
};

/** Bilgilerim: ad, unvan, telefon; e-posta, şube ve rol yalnızca okunur */
export function InfoPanel({ user, city, value, onChange }: Props) {
  // Unvanları patron belirler; patron kendi unvanını yazabilir
  const canTitle = user.role === "OWNER";
  const phoneDigits = value.phone.replace(/\D/g, "");
  const phoneBad = phoneDigits.length > 0 && !/^05\d{9}$/.test(phoneDigits);

  return (
    <Panel id="kimlik" icon={IdCard} title="Bilgilerim" note="Yazdıkça yukarıdaki kartın da değişir.">
      <Row label="Görünen ad" hint="Akışta ve sohbette bu yazar.">
        <LineInput
          value={value.name}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder={user.name}
          autoComplete="name"
          aria-label="Görünen ad"
          className="max-w-md"
        />
        {!value.name.trim() && <Warn>Adsız olmaz, en azından bir ad yaz.</Warn>}
      </Row>

      <Row label="Unvan" hint={canTitle ? undefined : "Unvanını patron belirler."}>
        {canTitle ? (
          <LineInput
            value={value.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="Genel Müdür"
            aria-label="Unvan"
            className="max-w-md"
          />
        ) : (
          <p className="text-sm">{value.title}</p>
        )}
      </Row>

      <Row label="Telefon" hint="Yalnızca ekip görür.">
        <LineInput
          value={formatPhone(value.phone)}
          onChange={(e) => onChange({ phone: e.target.value.replace(/\D/g, "").slice(0, 11) })}
          inputMode="tel"
          autoComplete="tel"
          placeholder="0532 123 45 67"
          aria-label="Telefon"
          className="max-w-[15rem] tabular-nums"
        />
        {phoneBad && <Warn>Numara 05 ile başlamalı ve 11 hane olmalı.</Warn>}
      </Row>

      <Row label="E-posta" hint="Giriş adresin. Değişmesi gerekirse patrona yaz.">
        <p className="text-sm">{user.email}</p>
      </Row>

      <Row label="Şube ve rol">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          {city}
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
            {ROLE_LABEL[user.role]}
          </span>
          <span className="w-full text-xs text-muted-foreground">{ROLE_SCOPE[user.role]}</span>
        </p>
      </Row>
    </Panel>
  );
}
