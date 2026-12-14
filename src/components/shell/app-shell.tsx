"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { AvatarPicker } from "@/components/avatars/avatar-picker";
import { ReportComposer } from "@/features/reports/components/report-composer";
import type { ShellData } from "@/server/repo";
import { useAudit } from "@/stores/audit";
import { useProfile } from "@/stores/profile";
import { useSettings } from "@/stores/settings";
import { useWorkspace } from "@/stores/workspace";
import { MeetProvider } from "@/features/meet/components/meet-provider";
import { DayCloseProvider } from "@/features/day-close/day-close-provider";
import { FocusProvider } from "@/features/focus/components";
import { MemberAvatars } from "@/features/team/components/member-avatars";
import { CommandPalette } from "./command-palette";
import { MobileNav } from "./mobile-nav";
import { ReminderModal } from "./reminder-modal";
import { ShellProvider } from "./shell-context";
import { Sidebar } from "./sidebar";
import { Toaster } from "./toaster";
import { MobileHeader, MobilePageIntro, Topbar } from "./topbar";

export function AppShell({ shell, children }: { shell: ShellData; children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  // Tarayıcıda saklanan kişisel tercihler (avatar) — hidrasyondan sonra okunur
  useEffect(() => {
    useProfile.persist.rehydrate();
    useWorkspace.persist.rehydrate();
    useSettings.persist.rehydrate();
    void Promise.resolve(useAudit.persist.rehydrate()).then(() =>
      useAudit.getState().setActor(shell.viewer.id, shell.users),
    );
  }, [shell.viewer.id, shell.users]);

  return (
    <ShellProvider value={shell}>
      <MemberAvatars>
        <div className="relative min-h-dvh">
          <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
          <motion.div
            className="min-h-dvh lg:pl-[var(--sb)]"
            animate={{ "--sb": collapsed ? "88px" : "272px" } as never}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
            style={{ "--sb": "272px" } as React.CSSProperties}
          >
            <MobileHeader />
            <Topbar />
            <main className="mx-auto w-full max-w-[1440px] px-4 pt-4 pb-32 lg:px-8 lg:pt-0 lg:pb-12">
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
          <FocusProvider />
          <Toaster />
        </div>
      </MemberAvatars>
    </ShellProvider>
  );
}
