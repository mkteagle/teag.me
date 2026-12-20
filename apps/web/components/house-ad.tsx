import Link from "next/link";
import { ScanLine } from "lucide-react";

export function HouseAd() {
  return (
    <aside aria-label="Advertisement" className="my-6">
      <Link href="/scanner" className="group flex items-center gap-4 rounded-2xl border bg-card px-4 py-4 hover:border-foreground/40 sm:px-6">
        <ScanLine className="size-11 shrink-0 rounded-xl bg-[#fff1c4] p-2 text-[#212b32]" aria-hidden />
        <div className="grow">
          <p className="text-xs text-muted-foreground">Ad · teag.me Scanner</p>
          <p className="font-semibold">Scan a QR code straight from a screenshot.</p>
          <p className="text-sm text-muted-foreground">Save the link in your history and open it later.</p>
        </div>
        <span className="text-sm font-semibold group-hover:underline"><span className="hidden sm:inline">Get the app </span>↗</span>
      </Link>
    </aside>
  );
}
