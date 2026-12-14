import { CheckCircle2, Circle, CircleDashed, Eye, type LucideIcon } from "lucide-react";
import type { Priority, TaskStatus } from "@/server/types";

export const TASK_COLUMNS: { id: TaskStatus; label: string; icon: LucideIcon; iconClass: string }[] = [
  { id: "TODO", label: "Yapılacak", icon: Circle, iconClass: "text-muted-foreground" },
  { id: "IN_PROGRESS", label: "Yapılıyor", icon: CircleDashed, iconClass: "text-primary" },
  { id: "REVIEW", label: "İncelemede", icon: Eye, iconClass: "text-info" },
  { id: "DONE", label: "Tamamlandı", icon: CheckCircle2, iconClass: "text-success" },
];

export const PRIORITY: Record<Priority, { label: string; className: string; bars: number }> = {
  LOW: { label: "Düşük", className: "text-muted-foreground", bars: 1 },
  MEDIUM: { label: "Orta", className: "text-info", bars: 2 },
  HIGH: { label: "Yüksek", className: "text-warning", bars: 3 },
  URGENT: { label: "Acil", className: "text-destructive", bars: 4 },
};
