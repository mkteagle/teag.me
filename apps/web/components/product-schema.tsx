import { scannerStoreUrls } from "@/lib/scanner-stores";

export function ProductSchema({ scanner = false }: { scanner?: boolean }) {
  const url = scanner ? "https://teag.me/scanner" : "https://teag.me/";
  const app = {
    "@type": scanner ? "MobileApplication" : "SoftwareApplication",
    name: scanner ? "QR Code by teag.me" : "teag.me QR Code Generator",
    url,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: scanner ? ["iOS", "Android"] : "Web",
    ...(scanner && { downloadUrl: Object.values(scannerStoreUrls) }),
    offers: [
      { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD", url: url + "#pricing" },
      { "@type": "Offer", name: "Pro monthly", price: "2.99", priceCurrency: "USD", url: url + "#pricing" },
    ],
  };
  const graph = scanner ? [app] : [{ "@type": "WebSite", name: "teag.me", url }, app];
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json.replace(/</g, "\\u003c") }} />;
}
