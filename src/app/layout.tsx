import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Playfair_Display } from "next/font/google";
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

const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  style: ["italic"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "NSCT Prep Portal",
  description: "Independent NSCT preparation and mock testing.",
  applicationName: "NSCT Prep Portal",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "NSCT Prep Portal" },
  icons: { icon: [{ url: "/logo.svg?v=2", type: "image/svg+xml" }, { url: "/favicon.ico?v=2" }], apple: "/apple-touch-icon.png?v=2" },
};

export const viewport: Viewport = { themeColor: "#f7f7ee", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${playfairDisplay.variable} h-full antialiased`}
    >
      <body className="site-breathing-background min-h-full flex flex-col"><AppProviders>{children}</AppProviders><VercelAnalytics /></body>
    </html>
  );
}
