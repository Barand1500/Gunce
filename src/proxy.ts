import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * İlk kapı (iyimser kontrol): yalnızca oturum çerezi VAR MI diye bakar.
 * Asıl doğrulama her sayfada/eylemde sunucuda yapılır (src/server/auth/session.ts).
 *
 * • Girişsiz biri panel sayfasına gelirse → /giris?geri=<gittiği yer>
 * • Girişli biri /giris'e gelirse → /panel
 */

/** Girişsiz açılabilen sayfalar */
const PUBLIC = ["/giris", "/sifremi-unuttum", "/davet", "/oturum-bitti"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = Boolean(getSessionCookie(request));
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (pathname === "/") {
    return NextResponse.redirect(new URL(hasSession ? "/panel" : "/giris", request.url));
  }

  if (!isPublic && !hasSession) {
    const url = new URL("/giris", request.url);
    url.searchParams.set("geri", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  if (pathname === "/giris" && hasSession) {
    const back = request.nextUrl.searchParams.get("geri");
    const safe = back && back.startsWith("/") && !back.startsWith("//") && !back.startsWith("/\\") ? back : "/panel";
    return NextResponse.redirect(new URL(safe, request.url));
  }

  // Sayfa, oturum düşerse kişiyi nereye geri getireceğini bilsin
  const forwarded = new Headers(request.headers);
  forwarded.set("x-gunce-path", `${pathname}${search}`);
  return NextResponse.next({ request: { headers: forwarded } });
}

export const config = {
  // API, Next dosyaları ve statik varlıklar hariç her şey
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg|brand/|.*\\.(?:png|jpg|jpeg|svg|webp|gif|ico|txt|xml|webmanifest)$).*)"],
};
