import type { Metadata } from "next";
import { ForgotView } from "@/features/auth/components/forgot-view";

export const metadata: Metadata = { title: "Şifremi unuttum" };

export default function ForgotPage() {
  return <ForgotView />;
}
