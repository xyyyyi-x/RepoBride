import type { Metadata, Viewport } from "next";

import { AppShell } from "@/components/layout/app-shell";
import { AppProviders } from "@/components/providers/app-providers";
import { THEME_BOOT_SCRIPT } from "@/components/theme/theme-provider";
import { APP_METADATA } from "@/lib/brand";

import "./globals.css";

export const metadata: Metadata = {
  title: APP_METADATA.title,
  description: APP_METADATA.description,
  applicationName: "RepoBride",
  icons: {
    icon: "/icon.svg"
  },
  openGraph: {
    title: "RepoBride",
    description: APP_METADATA.description,
    type: "website"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#090a0e" }
  ]
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <AppProviders>
          <AppShell>{children}</AppShell>
        </AppProviders>
      </body>
    </html>
  );
}
