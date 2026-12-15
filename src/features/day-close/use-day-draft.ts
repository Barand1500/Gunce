"use client";

import { useMemo } from "react";
import { useShell } from "@/components/shell/shell-context";
import { useMergedSchedule } from "@/features/schedule/store";
import { dayKey } from "@/features/schedule/time";
import { useMergedTasks, useWorkspace } from "@/stores/workspace";
import { buildDraft } from "./generate";
import { useTodayLog } from "./store";

/** Günü kapatan kişi: oturumdaki kullanıcı. */
export function useDayIdentity() {
  const { viewer, users } = useShell();
  return users.find((u) => u.id === viewer.id) ?? viewer;
}

/** Kişinin bugünkü rapor taslağı ve gün durumu */
export function useDayDraft() {
  const shell = useShell();
  const me = useDayIdentity();
  const blocks = useMergedSchedule(shell.dayClose.schedule, shell.now);
  const tasks = useMergedTasks(shell.dayClose.tasks);
  const addedProjects = useWorkspace((s) => s.addedProjects);
  const projects = useMemo(
    () => [
      ...shell.projects.map((p) => ({ ...p, customColor: undefined as string | undefined })),
      ...addedProjects
        .filter((p) => p.status !== "DONE" && !shell.projects.some((x) => x.id === p.id))
        .map((p) => ({ id: p.id, name: p.name, color: p.color, customColor: p.customColor })),
    ],
    [shell.projects, addedProjects],
  );
  const log = useTodayLog();
  const added = useWorkspace((s) => s.addedReports);

  const draft = useMemo(
    () =>
      buildDraft({
        userId: me.id,
        nowIso: shell.now,
        blocks,
        tasks,
        log: log.tasks,
        meetings: log.meetings,
        projects,
      }),
    [me.id, shell.now, blocks, tasks, log.tasks, log.meetings, projects],
  );

  const today = dayKey(shell.now);
  const sentReport = added.find((r) => r.userId === me.id && dayKey(r.createdAt) === today);
  const reportedToday = !!sentReport || (me.id === shell.viewer.id && shell.viewerReportedToday);

  return { me, draft, projects, reportedToday, sentReport };
}
