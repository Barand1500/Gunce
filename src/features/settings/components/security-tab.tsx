"use client";

import { motion } from "motion/react";
import { Eye, LockKeyhole, MonitorSmartphone, ShieldCheck } from "lucide-react";
import { Mascot } from "@/features/tour/mascot";
import { IDLE_OPTIONS, idleLabel, useSettings } from "@/stores/settings";
import { Chips, Panel, Row } from "./parts";

/**
 * Güvenlik (yalnızca patron): boşta kalınca kilit süresi ve geri kalan kuralların kısa özeti.
 * Kurallar sunucuda uygulanır; burada yalnızca anlaşılır biçimde anlatılır.
 */
export function SecurityTab() {
  const security = useSettings((s) => s.security);
  const save = useSettings((s) => s.setSecurity);
  const m = security.idleMin;

  return (
    <div className="space-y-5">
      <Panel
        id="kilit"
        icon={LockKeyhole}
        title="Boşta kalınca kilitle"
        note="Bilgisayar başında kimse yokken ekran açık kalmasın. Süre dolmadan bir dakika önce Güni uyarır."
      >
        <Row label="Kilit süresi" hint="Toplantıdayken kilitlenmez.">
          <Chips
            label="Kilit süresi"
            value={m}
            onChange={(v) => save({ ...security, idleMin: v })}
            options={IDLE_OPTIONS.map((v) => ({ value: v, label: idleLabel(v) }))}
          />
        </Row>
        <div className="flex items-center gap-4 py-4">
          <motion.span
            key={m}
            initial={{ scale: 0.85, rotate: -6, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 18 }}
          >
            <Mascot mood={m ? "sleep" : "relax"} size={52} still={!m} />
          </motion.span>
          <p className="text-sm text-muted-foreground">
            {m ? (
              <>
                <span className="font-medium text-foreground">{idleLabel(m)}</span> boyunca fare ya da klavye kıpırdamazsa
                Günce uykuya dalar; tekrar şifreyle girilince kalınan sayfaya dönülür.
              </>
            ) : (
              "Kilit kapalı: ekran, çıkış yapılana kadar açık kalır. Ortak bilgisayarlarda önermem."
            )}
          </p>
        </div>
      </Panel>

      <Panel id="kurallar" icon={ShieldCheck} title="Her zaman geçerli olanlar" note="Bunlar değiştirilemez; yalnızca bilgin olsun.">
        <Row label="Oturum süresi" hint="Kullandıkça uzar.">
          <p className="text-sm">
            &ldquo;Beni hatırla&rdquo; ile <span className="font-medium">14 gün</span>; kişi Hesabım&apos;dan tüm
            cihazlardan çıkabilir.
          </p>
        </Row>
        <Row label="Yeni cihaz" hint="Kişinin kendisine gider.">
          <p className="flex items-start gap-2 text-sm">
            <MonitorSmartphone className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            Biri daha önce görmediğimiz bir cihazdan girince ona &ldquo;Yeni bir cihazdan giriş&rdquo; bildirimi düşer.
          </p>
        </Row>
        <Row label="Bakış modu" hint="Yalnızca patron.">
          <p className="flex items-start gap-2 text-sm">
            <Eye className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            Ekip&apos;te bir kişinin sayfasından &ldquo;Onun gözünden bak&rdquo; ile onun ekranını
            görebilirsin (sen &ldquo;Çık&rdquo; diyene kadar). Bu sırada hiçbir şey gönderilemez ve değiştirilemez; açılıp kapandığı işlem geçmişine yazılır.
          </p>
        </Row>
        <Row label="Giriş denemeleri">
          <p className="text-sm">5 dakikada en fazla 8 deneme; sonra kısa bir bekleme.</p>
        </Row>
      </Panel>
    </div>
  );
}
