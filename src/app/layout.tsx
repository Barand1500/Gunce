import type { Metadata, Viewport } from "next";
import { Splash, splashScript } from "@/components/brand/splash";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { fontVariables } from "@/theme/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Günce", template: "%s · Günce" },
  description: "Her gün, bir iz.",
  applicationName: "Günce",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4eee4" },
    { media: "(prefers-color-scheme: dark)", color: "#14110f" },
  ],
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={`${fontVariables} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: splashScript }} />
      </head>
      <body className="min-h-full">
        <ThemeProvider>
          <Splash />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
