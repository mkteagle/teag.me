import { ProductSchema } from "@/components/product-schema";
import { publicMetadata } from "@/lib/public-metadata";
import Image from "next/image";
import Link from "next/link";
import { scannerStoreUrls } from "@/lib/scanner-stores";
import { ScannerStoreBadge, ScannerWordmark } from "@/components/scanner/scanner-brand";

export const metadata = publicMetadata(
  "/scanner",
  "QR Code Scanner for iPhone and Android | teag.me",
  "Scan QR codes from the camera or a screenshot on iPhone and Android. Preview the destination before opening it, without uploading your photo.",
);

const supportEmail = "support@kindlingsignal.com";

const features = [
  ["Preview the destination", "See the domain and full URL before you decide to open it."],
  ["Scan a screenshot", "Tap Photos in the scanner, choose the screenshot, then review the link. The image stays on your phone."],
  ["Create and track codes", "Make a static code without an account, or sign in to create editable teag.me codes and see scan analytics."],
];

export default function ScannerPage() {
  return (
    <>
      <ProductSchema scanner />
      <header className="border-b">
        <div className="full-bleed flex flex-wrap items-center justify-between gap-4 py-4">
          <Link href="/" aria-label="teag.me home"><ScannerWordmark showTag={false} /></Link>
          <nav aria-label="Scanner" className="flex flex-wrap items-center gap-5 text-sm font-semibold">
            <Link href="#details" className="hover:text-accent">Features</Link>
            <Link href="#pricing" className="hover:text-accent">Pricing</Link>
            <Link href="#support" className="hover:text-accent">Support</Link>
            <Link href="#download" className="hidden hover:text-accent sm:inline">Get the app</Link>
          </nav>
        </div>
      </header>
      <main className="full-bleed">
        <section className="grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
          <div>
            <h1 className="max-w-[13ch] text-[clamp(2.5rem,6vw,5.1rem)] font-extrabold leading-[0.98] tracking-[-0.065em]">See where a QR code goes</h1>
            <p className="mt-5 max-w-[39ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
              Scan with your iPhone or Android phone and preview the destination before opening it. You can also create and share your own codes.
            </p>
            <div id="download" className="mt-7 flex flex-wrap gap-3">
              <ScannerStoreBadge store="apple" href={scannerStoreUrls.apple} analyticsAction="app_store_hero" />
              <ScannerStoreBadge store="google" href={scannerStoreUrls.google} analyticsAction="google_play_hero" />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">Free to scan and create static codes.</p>
          </div>
          <div className="mx-auto w-full max-w-[290px] overflow-hidden rounded-[26px] border bg-card">
            <Image src="/scanner/screenshots/saffron-link.webp" alt="QR Code by teag.me showing a link preview on iPhone" width={600} height={1304} className="h-auto w-full" priority />
          </div>
        </section>

        <section id="details" className="grid scroll-mt-6 gap-7 border-y py-8 sm:grid-cols-3 sm:py-11" aria-label="Scanner features">
          {features.map(([name, detail]) => <div key={name}><h2 className="text-lg font-bold">{name}</h2><p className="mt-2 max-w-[34ch] text-sm leading-relaxed text-muted-foreground">{detail}</p></div>)}
        </section>

        <p className="mt-6">Printing a code? <Link href="/docs#codes" className="font-semibold underline">Compare static and dynamic QR codes</Link>.</p>

        <section id="pricing" className="grid scroll-mt-6 gap-5 py-12 sm:grid-cols-2 sm:py-16">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">Scanner pricing</h2>
            <p className="mt-3 max-w-[39ch] leading-relaxed text-muted-foreground">Scanning and static codes are free. A free account can sync 100 URL captures and create up to 10 active dynamic codes.</p>
          </div>
          <div className="rounded-2xl border bg-card p-6">
            <h3 className="text-lg font-bold">teag.me Pro</h3>
            <p className="my-3 text-3xl font-extrabold">$2.99 <span className="text-sm font-medium text-muted-foreground">per month</span></p>
            <p className="mb-5 text-sm text-muted-foreground">Unlimited synced history and active dynamic codes, with up to 50,000 tracked scans per month.</p>
            <div className="flex flex-wrap gap-3">
              <ScannerStoreBadge store="apple" href={scannerStoreUrls.apple} analyticsAction="app_store_pricing" />
              <ScannerStoreBadge store="google" href={scannerStoreUrls.google} analyticsAction="google_play_pricing" />
            </div>
          </div>
        </section>

        <section id="support" aria-labelledby="scanner-support" className="scroll-mt-6 border-t py-10 sm:py-14">
          <h2 id="scanner-support" className="text-3xl font-extrabold tracking-tight">Scanner support</h2>
          <p className="mt-3 max-w-[52ch] leading-relaxed text-muted-foreground">
            Contact Kindling Signal for help with teag.me Scanner, including scanning, account access, and subscriptions.
          </p>
          <a href={`mailto:${supportEmail}`} className="mt-4 inline-flex min-h-11 items-center break-all font-semibold text-accent underline underline-offset-4">
            {supportEmail}
          </a>
        </section>
      </main>
      <footer className="border-t">
        <div className="full-bleed flex flex-wrap items-center justify-between gap-4 py-6 text-sm text-muted-foreground">
          <Link href="/" aria-label="teag.me home"><ScannerWordmark showTag={false} logoSize={22} /></Link>
          <nav className="flex flex-wrap gap-4" aria-label="Footer">
            <Link href="#support">Support</Link>
            <Link href="/scanner/privacy">Privacy</Link><Link href="/scanner/terms">Terms</Link><Link href="/scanner/delete-account">Delete account</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
