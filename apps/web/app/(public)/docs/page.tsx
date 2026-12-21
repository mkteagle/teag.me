import { PublicAd } from "@/components/public-ad";
import { getCurrentUser } from "@/lib/auth-session";
import { publicMetadata } from "@/lib/public-metadata";
import Link from "next/link";
import { TeagWordmark } from "@/components/brand/teag-mark";
import { Footer } from "@/components/layout/footer";
import { CssPlayground } from "@/components/link-pages/css-playground";
import { Button } from "@/components/ui/button";

export const metadata = publicMetadata(
  "/docs",
  "How to edit dynamic QR codes and publish link pages | teag.me",
  "Change a printed QR code’s destination, create a link page, review scan activity and customize your page with CSS.",
);

export default async function DocsPage() {
  const user = await getCurrentUser();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b">
        <div className="full-bleed flex min-h-20 flex-wrap items-center justify-between gap-3 py-3">
          <TeagWordmark href="/" />
          <Button variant="outline" size="sm" asChild><Link href="/dashboard">Open workspace</Link></Button>
        </div>
      </header>
      <main className="full-bleed flex-1 space-y-11 py-9 sm:py-12">
        <div>
          <h1 className="text-4xl font-extrabold tracking-[-0.055em] sm:text-5xl">QR codes and link pages</h1>
          <p className="mt-3 text-muted-foreground">Create codes, share links, and see what people open.</p>
          <nav aria-label="On this page" className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
            <a href="#codes" className="underline underline-offset-4">QR codes</a>
            <a href="#link-pages" className="underline underline-offset-4">Link pages</a>
            <a href="#activity" className="underline underline-offset-4">Activity</a>
            <a href="#custom-css" className="underline underline-offset-4">Custom CSS</a>
          </nav>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <section id="codes" className="scroll-mt-4 rounded-2xl border p-5">
            <h2 className="text-lg font-bold">QR codes</h2>
            <p className="mt-2 text-sm text-muted-foreground">A dynamic code points to an editable short link. A static code that contains a URL directly always encodes that same address.</p>
            <p className="mt-3 text-sm">To change a dynamic code after printing, open its actions in your workspace. Choose <strong>Edit QR code</strong>, change <strong>Destination URL</strong> and select <strong>Update QR Code</strong>. Scan the original print to check the result.</p>
            <p className="mt-3 text-sm"><Link className="underline" href="/guides/menu-qr-code">Follow a menu example</Link> or <Link className="underline" href="/auth/login?callbackURL=/generate" data-marketing-cta="create_docs">create a QR code</Link>.</p>
          </section>
          <section id="link-pages" className="scroll-mt-4 rounded-2xl border p-5">
            <h2 className="text-lg font-bold">Link pages</h2>
            <p className="mt-2 text-sm text-muted-foreground">Create a page, add a profile and blocks, then publish. Use Quick add to share a new link. Open the editor to download or share the page’s QR code.</p>
            <p className="mt-2 text-sm font-medium">For example, publish a profile with links to your store, booking calendar and newsletter. Free includes one link page. Pro includes unlimited link pages.</p>
            <p className="mt-3 text-sm"><Link className="underline" href="/auth/login?callbackURL=/link-pages" data-marketing-cta="link_pages_docs">Open link pages</Link></p>
          </section>
          <section id="activity" className="scroll-mt-4 rounded-2xl border p-5">
            <h2 className="text-lg font-bold">Activity</h2>
            <p className="mt-2 text-sm text-muted-foreground">See code scans, link page visits, and clicks in one timeline. Free includes seven days of analytics and 500 tracked scans each month.</p>
            <p className="mt-3 text-sm"><Link className="underline" href="/#pricing">Compare tracking limits</Link></p>
          </section>
        </div>
        <PublicAd userId={user?.id} />
        <section id="custom-css" className="scroll-mt-4 space-y-4">
          <h2 className="text-3xl font-extrabold tracking-tight">Customize a link page with CSS</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>In the editor, open <strong className="text-foreground">Custom CSS and selectors</strong>.</li>
            <li>Copy a selector for the part you want to style, or start with one of the examples below.</li>
            <li>Paste the CSS into the editor. Check the live preview and publish when ready.</li>
          </ol>
          <p className="text-sm text-muted-foreground">The page supports media queries, keyframes, and gradients. Upload images in the editor to use them in your design.</p>
          <CssPlayground />
        </section>
      </main>
      <Footer />
    </div>
  );
}
