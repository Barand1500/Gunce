import { redirect } from "next/navigation";

// Asıl yönlendirme src/proxy.ts'te: girişliyse /panel, değilse /giris. Bu yalnızca yedek.
export default function Home() {
  redirect("/giris");
}
