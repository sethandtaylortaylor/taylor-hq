import "@fontsource-variable/newsreader/index.css";
import type { Metadata, Viewport } from "next";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import { OfflineBanner, RegisterServiceWorker } from "@/components/offline";
import "./globals.css";
import "./studio.css";
import "./edition.css";

export const metadata: Metadata = {
  title: "Taylor HQ",
  description: "A calm shared home base for the family.",
  applicationName: "Taylor HQ",
  appleWebApp: { capable: true, title: "Taylor HQ", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F5F1" },
    { media: "(prefers-color-scheme: dark)", color: "#101522" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <OfflineBanner />
        {children}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
