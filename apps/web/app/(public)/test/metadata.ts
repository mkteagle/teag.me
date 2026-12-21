import type { Metadata } from "next";

export function testerMetadata(closed = false): Metadata {
  const title = closed ? "Scanner test full" : "Test teag.me Scanner on Android";
  const description = closed
    ? "All spots are taken. Return here for the daily QR riddle."
    : "Join the 14-day QR challenge and get six months of Pro free as a confirmed tester.";
  const base = process.env.NEXT_PUBLIC_BASE_URL || "https://teag.me";
  const url = new URL(closed ? "/test/closed" : "/test", base).href;
  const image = new URL("/scanner/android-test.png", base).href;

  return {
    title,
    description,
    robots: { index: false, follow: false },
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      siteName: "teag.me",
      images: [{
        url: image,
        width: 1200,
        height: 630,
        alt: "teag.me Scanner Android test. 14 days, 14 QR riddles. Scan to open teag.me/test.",
      }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
