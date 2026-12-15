import type { Metadata } from "next";
import { LoginView } from "@/features/auth/components/login-view";
import type { QuickPerson } from "@/features/auth/components/quick-login";
import { isDemo } from "@/server/auth/auth";
import { users } from "@/server/mock/data";

export const metadata: Metadata = { title: "Giriş" };

const LABEL = { OWNER: "Patron", MANAGER: "Müdür", EMPLOYEE: "Çalışan" } as const;

export default function LoginPage() {
  // Hızlı giriş yalnızca yerel demo modunda (veritabanı yok, üretim değil)
  const quick: QuickPerson[] =
    isDemo && process.env.NODE_ENV !== "production"
      ? ["u-owner", "u-mgr", "u-ahmet"].flatMap((id) => {
          const u = users.find((x) => x.id === id);
          return u ? [{ id: u.id, name: u.name, label: LABEL[u.role], avatar: u.avatar }] : [];
        })
      : [];
  return <LoginView quick={quick} />;
}
