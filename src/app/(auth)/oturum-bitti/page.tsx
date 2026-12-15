import type { Metadata } from "next";
import { SessionEndedView } from "@/features/auth/components/session-ended-view";

export const metadata: Metadata = { title: "Oturum kapandı" };

export default function SessionEndedPage() {
  return <SessionEndedView />;
}
