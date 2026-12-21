import Link from "next/link";
import { TeagWordmark } from "@/components/brand/teag-mark";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { publicMetadata } from "@/lib/public-metadata";

export const metadata = publicMetadata(
  "/guides/menu-qr-code",
  "How to make a QR code for a restaurant menu | teag.me",
  "Print a menu QR code once, change the destination when your menu changes, and test the printed code before service.",
);

const steps = [
  ["Publish your menu", "Copy the public link to your menu page or PDF. Open it on a phone in a private browser window. If it asks you to sign in, change the sharing settings before you print."],
  ["Make a dynamic QR code", "Paste the menu link into the generator and download the QR code. Leave expiration off for permanent table signs. Save a copy of the image for your printer."],
  ["Test a table sign", "Print one sign at its final size. Keep a clear margin around the code and try scanning it at the table under evening lighting. Include a readable menu address for guests who prefer typing."],
  ["Switch to the next menu", "In your workspace, open the code’s actions and choose Edit QR code. Replace the Destination URL and select Update QR Code. Scan the original sign again and check the menu date and prices."],
];

export default function MenuGuide() {
  return (
    <>
      <header className="border-b">
        <div className="full-bleed flex items-center justify-between gap-4 py-5">
          <TeagWordmark href="/" />
          <Link className="font-semibold underline" href="/docs#codes">QR code help</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-9 px-5 py-12 sm:py-16">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">How to make a QR code for a restaurant menu</h1>
        <p className="text-lg leading-relaxed">When lunch changes to dinner, the sign on the table can stay. A dynamic QR code sends guests through a short link you control.</p>
        <figure className="rounded-2xl border bg-card p-6">
          <figcaption className="font-bold">Example · One table sign, two menus</figcaption>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
            <dt>At noon</dt><dd className="break-all font-mono">example.com/lunch</dd>
            <dt>After your edit</dt><dd className="break-all font-mono">example.com/dinner</dd>
          </dl>
        </figure>
        <ol className="list-decimal space-y-7 pl-6 marker:font-bold">
          {steps.map(([title, detail]) => (
            <li key={title} className="pl-1">
              <h2 className="text-xl font-bold">{title}</h2>
              <p className="mt-2 leading-relaxed text-muted-foreground">{detail}</p>
            </li>
          ))}
        </ol>
        <p>Want guests to choose between menus? Put both links on a <Link href="/docs#link-pages" className="underline">link page</Link> and share its QR code.</p>
        <Button asChild size="lg">
          <Link href="/auth/login?callbackURL=/generate" data-marketing-cta="create_menu">Create a menu QR code</Link>
        </Button>
      </main>
      <Footer />
    </>
  );
}
