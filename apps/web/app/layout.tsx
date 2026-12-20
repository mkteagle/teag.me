import { Inter, JetBrains_Mono, Sora } from "next/font/google";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";
import "@/styles/globals.css";
import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { PostHogProvider } from "@/providers/posthog-provider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});
const sora = Sora({
  subsets: ["latin"],
  variable: "--font-heading",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://teag.me";

export const metadata: Metadata = {
  title: "teag.me | QR Code Generator and Scan Tracking",
  description:
    "Create QR codes, shorten links, and track scans for free. Free accounts may see ads. Sign in with Pro to remove ads and unlock deeper analytics.",
  other: { "google-adsense-account": "ca-pub-6302416270975264" },
  metadataBase: new URL(baseUrl),
  openGraph: {
    title: "teag.me | QR Code Generator and Scan Tracking",
    description:
      "Create QR codes, shorten links, and track scans for free. Free accounts may see ads. Sign in with Pro to remove ads and unlock deeper analytics.",
    url: baseUrl,
    siteName: "Teag.me",
    images: [
      {
        url: "/og-image.png", // Replace with your actual image path
        width: 1200,
        height: 630,
        alt: "Teag.me - QR Code Generation and Tracking",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "teag.me | QR Code Generator and Scan Tracking",
    description:
      "Create QR codes, shorten links, and track scans for free. Free accounts may see ads. Sign in with Pro to remove ads and unlock deeper analytics.",
    images: ["/og-image.png"], // Replace with your actual image path
  },
  icons: {
    icon: [
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/apple-touch-teag.png",
  },
  manifest: "/site.webmanifest",
  robots: {
    index: true,
    follow: true,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Teag.me",
  },
};

export const viewport: Viewport = {
  themeColor: "#FAF8F3",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${sora.variable} ${jetbrainsMono.variable} font-sans`}
      >
        <PostHogProvider>
          <ThemeProvider>
            <div className="min-h-dvh w-full">{children}</div>
            <Toaster />
          </ThemeProvider>
        </PostHogProvider>
        <Analytics />
      </body>
    </html>
  );
}
