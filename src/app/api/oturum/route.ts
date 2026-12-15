import { NextResponse, type NextRequest } from "next/server";

/**
 * Geçersiz kalmış oturum çerezini temizler ve "Oturumun uykuya daldı" ekranına yönlendirir.
 * (Sayfalar çerez silemez; bu küçük uç nokta silebilir.)
 */
export function GET(request: NextRequest) {
  const back = request.nextUrl.searchParams.get("geri") ?? "/panel";
  const safe = back.startsWith("/") && !back.startsWith("//") && !back.startsWith("/\\") ? back : "/panel";
  const url = new URL("/oturum-bitti", request.url);
  url.searchParams.set("geri", safe);
  const res = NextResponse.redirect(url);
  for (const c of request.cookies.getAll()) {
    if (/^(?:__Secure-)?better-auth\./.test(c.name)) res.cookies.delete(c.name);
  }
  return res;
}
