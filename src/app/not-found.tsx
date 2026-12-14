import type { Metadata } from "next";
import { StatusPage } from "@/features/guni/status-page";

export const metadata: Metadata = { title: "Sayfa bulunamadı" };

/** Eşleşmeyen her adres ve notFound() için: Güni kayboldu. */
export default function NotFound() {
  return (
    <StatusPage
      code="404"
      mood="lost"
      title="Bu sayfayı bulamadım"
      text="Her yeri aradım ama burada bir iz yok. Belki adres değişti, belki de hiç var olmadı."
      primary={{ label: "Panele dön", href: "/panel" }}
      secondary={{ label: "Akışa göz at", href: "/akis" }}
    />
  );
}
