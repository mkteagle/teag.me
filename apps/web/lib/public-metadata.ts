import type { Metadata } from "next";

export function publicMetadata(path: string, title: string, description: string): Metadata {
  const url = new URL(path, "https://teag.me").href;
  const images = ["https://teag.me/og-image.png"];
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: "teag.me", type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
