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
  title: "OpenMind",
  description: "OpenMind learning, practice, and mock testing.",
  applicationName: "OpenMind",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "OpenMind" },
  icons: {
    icon: [{ url: "/brand/openmind-favicon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" }],
  },
  ...(process.env.NEXT_PUBLIC_SITE_URL ? { metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL), alternates: { canonical: "/" }, openGraph: { type: "website", siteName: "OpenMind", title: "OpenMind", description: "Learning, practice, progress, and study momentum in one place.", images: [{ url: "/brand/openmind-logo.svg", alt: "OpenMind" }] }, twitter: { card: "summary", title: "OpenMind", description: "Learning, practice, progress, and study momentum in one place.", images: ["/brand/openmind-logo.svg"] } } : {}),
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
