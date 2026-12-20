import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/providers/app-providers";
import { VercelAnalytics } from "@/components/analytics/vercel-analytics";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NSCT Prep Portal",
  description: "Independent NSCT preparation and mock testing.",
  applicationName: "NSCT Prep Portal",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "NSCT Prep Portal" },
  icons: { icon: [{ url: "/logo.svg", type: "image/svg+xml" }, { url: "/favicon.ico" }], apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#f3f0e8", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="site-breathing-background min-h-full flex flex-col"><AppProviders>{children}</AppProviders><VercelAnalytics /></body>
    </html>
  );
}
