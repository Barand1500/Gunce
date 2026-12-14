"use client";

import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { StatusPage } from "@/features/guni/status-page";
import { fontVariables } from "@/theme/fonts";

/** Kök düzende hata: kendi <html>/<body>'sini çizer (globals ve tema burada yeniden yüklenir). */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="tr" className={`${fontVariables} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full">
        <title>Bir şeyler ters gitti · Günce</title>
        <ThemeProvider>
          <StatusPage
            code="500"
            mood="lost"
            title="Günce bir an sendeledi"
            text="Sayfanın temeli yüklenemedi. Bir kez daha deneyelim; olmazsa birkaç dakika sonra tekrar uğra."
            primary={{ label: "Tekrar dene", onClick: () => retry() }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
