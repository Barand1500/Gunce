import { redirect } from "next/navigation";

// Aşama 1'de oturum kontrolü eklenecek: girişliyse /panel, değilse /giris.
export default function Home() {
  redirect("/giris");
}
