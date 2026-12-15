"use client";

import { useMemo } from "react";
import { useModule, useShell } from "@/components/shell/shell-context";
import { useChat } from "@/features/chat/store";
import { useDayDraft } from "@/features/day-close/use-day-draft";
import { useDesk } from "@/features/desk/store";
import { dayKey } from "@/features/schedule/time";
import { useAudit } from "@/stores/audit";
import type { Todo } from "@/features/desk/store";
import { buildReportDraft } from "./draft";

const NO_TODOS: Todo[] = [];

/** Oturumdaki kişinin bugünkü rapor taslağı (yalnızca gerçek olaylardan). */
export function useReportDraft() {
  const { now, impersonator } = useShell();
  const { me, draft: base } = useDayDraft();
  const audit = useAudit((s) => s.entries);
  const chat = useChat((s) => s.sent);
  const deskOn = useModule("masam");
  const scheduleOn = useModule("cizelge");
  const meetOn = useModule("toplanti");
  const deskOwner = useDesk((s) => s.owner);
  const todos = useDesk((s) => s.todos);
  // Masam kişiye özel: bakış modunda ya da masa başkasına bağlıyken taslağa girmez
  // Masam modülü kapalıysa da girmez
  const myTodos = deskOn && !impersonator && deskOwner === me.id ? todos : NO_TODOS;

  const draft = useMemo(() => {
    const d = buildReportDraft({ base, userId: me.id, nowIso: now, audit, chat, todos: myTodos });
    // Kapalı modüllerin izleri taslağa girmez (Çizelge, Toplantı)
    const lines = d.lines.filter((l) => (scheduleOn || l.source !== "schedule") && (meetOn || l.source !== "meeting"));
    return lines.length === d.lines.length ? d : { ...d, lines };
  }, [base, me.id, now, audit, chat, myTodos, scheduleOn, meetOn]);

  return { draft, userId: me.id, today: dayKey(now) };
}
