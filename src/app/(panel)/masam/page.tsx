import type { Metadata } from "next";
import { MasamView } from "@/features/desk/components/masam-view";

export const metadata: Metadata = { title: "Masam" };

/**
 * Masam — kişiye özel yapılacaklar ve notlar. Veri şimdilik tarayıcıda, kişi başına ayrı tutulur.
 * TODO(Aşama 1): `DeskItem` tablosundan, yalnızca oturumdaki kişinin kayıtları okunacak.
 */
export default function DeskPage() {
  return <MasamView />;
}
