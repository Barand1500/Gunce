import { Coffee, Eye, Headset, Target, Users, type LucideIcon } from "lucide-react";
import type { ScheduleKind } from "@/server/types";

/** Çizelge blok türleri — renkler token'lardan */
export const KINDS: Record<
  ScheduleKind,
  { label: string; icon: LucideIcon; dot: string; block: string; text: string }
> = {
  FOCUS: {
    label: "Odak",
    icon: Target,
    dot: "bg-chart-1",
    block: "bg-chart-1/10 border-chart-1",
    text: "text-chart-1",
  },
  MEETING: {
    label: "Toplantı",
    icon: Users,
    dot: "bg-chart-3",
    block: "bg-chart-3/10 border-chart-3",
    text: "text-chart-3",
  },
  REVIEW: {
    label: "İnceleme",
    icon: Eye,
    dot: "bg-chart-5",
    block: "bg-chart-5/12 border-chart-5",
    text: "text-chart-5",
  },
  BREAK: {
    label: "Mola",
    icon: Coffee,
    dot: "bg-chart-4",
    block: "bg-chart-4/10 border-chart-4",
    text: "text-chart-4",
  },
  SUPPORT: {
    label: "Destek",
    icon: Headset,
    dot: "bg-warning",
    block: "bg-warning/12 border-warning",
    text: "text-warning",
  },
};

export const DAY_START = 9;
export const DAY_END = 18;
