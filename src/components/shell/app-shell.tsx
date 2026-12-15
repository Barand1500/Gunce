"use client";

import { motion } from "motion/react";
import { useEffect } from "react";
import { AvatarPicker } from "@/components/avatars/avatar-picker";
import { ReportComposer } from "@/features/reports/components/report-composer";
import type { ShellData } from "@/server/repo";
import { useAudit } from "@/stores/audit";
import { MENU_WIDTH, useLayout } from "@/stores/layout";
import { useProfile } from "@/stores/profile";
import { useSettings } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { MeetProvider } from "@/features/meet/components/meet-provider";
import { DayCloseProvider } from "@/features/day-close/day-close-provider";
import { DeskProvider } from "@/features/desk/desk-provider";
import { FocusProvider } from "@/features/focus/components";
import { TourProvider } from "@/features/tour/tour";
import { rememberAccount } from "@/features/auth/known-accounts";
import { MemberAvatars } from "@/features/team/components/member-avatars";
import { CommandPalette } from "./command-palette";
import { IdleLock } from "./idle-lock";
import { MobileNav } from "./mobile-nav";
import { ReminderModal } from "./reminder-modal";
import { ShellProvider } from "./shell-context";
import { Sidebar } from "./sidebar";
import { Toaster } from "./toaster";
import { MobileHeader, MobilePageIntro, Topbar } from "./topbar";
import { VIEW_AS_BAR, ViewAsBanner } from "./view-as";

export function AppShell({ shell, children }: { shell: ShellData; children: React.ReactNode }) {
  const menu = useLayout((st) => st.menu);
  const setMenu = useLayout((st) => st.setMenu);

  const viewing = !!shell.impersonator;

  // Tarayıcıda saklanan kişisel tercihler (avatar) — hidrasyondan sonra okunur
  useEffect(() => {
    void Promise.resolve(useProfile.persist.rehydrate()).then(() => {
      // Kişinin kayıtlı avatarı (Hesabım) bu tarayıcıdaki eski seçimden önce gelir
      const { viewer } = shell;
      if (viewer.avatar && useProfile.getState().avatars[viewer.name] !== viewer.avatar)
        useProfile.getState().setAvatar(viewer.name, viewer.avatar);
    });
    void useLayout.persist.rehydrate();
    useWorkspace.persist.rehydrate();
    useSettings.persist.rehydrate();
    // Bakış modunda işlem geçmişine patron yazılır (bakılan kişi değil)
    void Promise.resolve(useAudit.persist.rehydrate()).then(() =>
      useAudit.getState().setActor(shell.impersonator?.id ?? shell.viewer.id, shell.users),
    );
  }, [shell]);

  // "Bu cihazda kimler var": giriş ekranında bir dahaki sefere avatarıyla görünsün (bakış modu hariç)
  useEffect(() => {
    if (viewing) return;
    rememberAccount({ name: shell.viewer.name, email: shell.viewer.email, avatar: shell.viewer.avatar });
  }, [viewing, shell.viewer.name, shell.viewer.email, shell.viewer.avatar]);

  return (
    <ShellProvider value={shell}>
      <MemberAvatars>
        <div
          className="relative min-h-dvh"
          style={{ "--viewas": `${viewing ? VIEW_AS_BAR : 0}px`, paddingTop: "var(--viewas)" } as React.CSSProperties}
        >
          <ViewAsBanner />
          <Sidebar mode={menu} onMode={setMenu} />
          <motion.div
            className="min-h-dvh lg:pl-[var(--sb)]"
            animate={{ "--sb": `${MENU_WIDTH[menu]}px` } as never}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
            style={{ "--sb": "272px" } as React.CSSProperties}
          >
            <MobileHeader />
            <Topbar />
            <main className="mx-auto w-full max-w-[1680px] px-3 pt-4 pb-32 sm:px-4 lg:px-5 lg:pt-0 lg:pb-12">
              <MobilePageIntro />
              {children}
            </main>
          </motion.div>
          <MobileNav />
          <ReportComposer />
          <CommandPalette />
          <ReminderModal />
          <AvatarPicker name={shell.viewer.name} />
          <MeetProvider />
          <DayCloseProvider />
          <DeskProvider />
          <FocusProvider />
          <TourProvider />
          <IdleLock />
          <Toaster />
        </div>
      </MemberAvatars>
    </ShellProvider>
  );
}
